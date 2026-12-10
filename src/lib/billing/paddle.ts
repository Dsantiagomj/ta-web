// Paddle Billing (plan B, S5). Firma del webhook:
// https://developer.paddle.com/webhooks/signature-verification (cabecera
// `Paddle-Signature: ts=<segundos>;h1=<hex>`, h1 = HMAC-SHA256 hex de "ts:cuerpo" con el
// secreto del destino; con la rotación del secreto pueden venir varias h1). La guía fija 5
// segundos como valor de sus SDK y marca la comprobación como opcional en una implementación
// manual; aquí el valor por defecto es 300 s, el de Polar, para no rechazar webhooks reales
// por desfase de reloj. El replay lo cubre la idempotencia por `event_id` (PAY-2). API: https://developer.paddle.com/api-reference/overview
// (transacciones, portal-sessions y cancelación de suscripciones).
import { createHmac } from 'node:crypto'

import {
  asDate,
  asObject,
  asString,
  parseJson,
  requestJson,
  requireUrl,
  safeEqual,
  type FetchLike,
} from './http'
import type { BillingAdapter, BillingEvent, WebhookInput, WebhookVerification } from './types'
import type { EntitlementStatus } from '@/lib/members/entitlements'

const DEFAULT_TOLERANCE_SECONDS = 5 * 60

export type PaddleConfig = {
  apiKey: string
  webhookSecret: string
  environment: 'production' | 'sandbox'
  /** Diferencia máxima de reloj con el webhook; 300 s por defecto (ver arriba). */
  toleranceSeconds?: number
  fetch?: FetchLike
}

/** Estado de Paddle al de ENT-1; una cancelación programada sigue dando lo pagado. */
function mapStatus(status: unknown, scheduledAction: unknown): EntitlementStatus | null {
  switch (status) {
    case 'active':
    case 'trialing':
      return scheduledAction === 'cancel' ? 'canceled' : 'active'
    case 'past_due':
      return 'past_due'
    case 'paused':
    case 'canceled':
      return 'revoked'
    default:
      return null
  }
}

export function createPaddleAdapter(config: PaddleConfig): BillingAdapter {
  const fetchImpl = config.fetch ?? fetch
  const tolerance = config.toleranceSeconds ?? DEFAULT_TOLERANCE_SECONDS
  const base =
    config.environment === 'sandbox' ? 'https://sandbox-api.paddle.com' : 'https://api.paddle.com'

  return {
    provider: 'paddle',

    async createCheckout({ memberId, priceId }) {
      // Sin successUrl: la API de Paddle no tiene campo de vuelta; lo pone Paddle.js (types.ts).
      const response = asObject(
        await requestJson('paddle', fetchImpl, `${base}/transactions`, {
          method: 'POST',
          token: config.apiKey,
          body: {
            items: [{ price_id: priceId, quantity: 1 }],
            custom_data: { memberId },
          },
        }),
      )
      return requireUrl('paddle', asObject(asObject(response?.data)?.checkout)?.url)
    },

    async portalUrl({ customerRef }) {
      if (customerRef === null) throw new Error('paddle necesita el cliente para el portal')
      const response = asObject(
        await requestJson(
          'paddle',
          fetchImpl,
          `${base}/customers/${encodeURIComponent(customerRef)}/portal-sessions`,
          { method: 'POST', token: config.apiKey, body: {} },
        ),
      )
      const urls = asObject(asObject(response?.data)?.urls)
      return requireUrl('paddle', asObject(urls?.general)?.overview)
    },

    async cancel({ subscriptionId }) {
      await requestJson(
        'paddle',
        fetchImpl,
        `${base}/subscriptions/${encodeURIComponent(subscriptionId)}/cancel`,
        {
          method: 'POST',
          token: config.apiKey,
          body: { effective_from: 'next_billing_period' },
        },
      )
    },

    verifyWebhook({ headers, body, now = new Date() }: WebhookInput): WebhookVerification {
      let timestamp: string | null = null
      const signatures: string[] = []
      for (const part of (headers.get('paddle-signature') ?? '').split(';')) {
        const [key, value] = part.split('=')
        if (key === 'ts' && value) timestamp = value
        if (key === 'h1' && value) signatures.push(value)
      }
      if (timestamp === null || signatures.length === 0) {
        return { ok: false, reason: 'missing_headers' }
      }

      const seconds = /^\d{1,15}$/.test(timestamp) ? Number(timestamp) : NaN
      if (Number.isNaN(seconds) || Math.abs(now.getTime() / 1000 - seconds) > tolerance) {
        return { ok: false, reason: 'stale_timestamp' }
      }

      const expected = createHmac('sha256', config.webhookSecret)
        .update(`${timestamp}:${body}`)
        .digest()
      let valid = false
      for (const signature of signatures) {
        valid = safeEqual(Buffer.from(signature, 'hex'), expected) || valid
      }
      if (!valid) return { ok: false, reason: 'bad_signature' }
      // Ya autenticado el cuerpo, su `event_id` es el id de idempotencia.
      return { ok: true, eventId: asString(asObject(parseJson(body))?.event_id) }
    },

    parseEvent(body, headerEventId): BillingEvent {
      const event = asObject(parseJson(body))
      const eventId = asString(event?.event_id) ?? headerEventId
      const type = asString(event?.event_type)
      const data = asObject(event?.data)
      if (!event || !type) return { kind: 'ignored', eventId, reason: 'malformed' }

      if (type === 'adjustment.created' || type === 'adjustment.updated') {
        // Solo un reembolso total aprobado quita el acceso.
        const subscriptionId = asString(data?.subscription_id)
        if (
          data?.action !== 'refund' ||
          data?.status !== 'approved' ||
          data?.type !== 'full' ||
          subscriptionId === null
        ) {
          return { kind: 'ignored', eventId, reason: 'unknown_event' }
        }
        return {
          kind: 'subscription',
          provider: 'paddle',
          eventId,
          status: 'revoked',
          subscriptionId,
          customerRef: asString(data?.customer_id),
          memberId: null,
          currentPeriodEnd: null,
          occurredAt: asDate(event.occurred_at),
        }
      }

      if (!type.startsWith('subscription.')) {
        return { kind: 'ignored', eventId, reason: 'unknown_event' }
      }
      const subscriptionId = asString(data?.id)
      if (subscriptionId === null) return { kind: 'ignored', eventId, reason: 'malformed' }

      const status =
        type === 'subscription.activated'
          ? 'active'
          : mapStatus(data?.status, asObject(data?.scheduled_change)?.action)
      if (status === null) return { kind: 'ignored', eventId, reason: 'unsupported_status' }

      const currentPeriodEnd = asDate(asObject(data?.current_billing_period)?.ends_at)
      // Un fin ausente o ilegible con un estado que da acceso fallaría abierto (null = manual).
      if (status !== 'revoked' && currentPeriodEnd === null) {
        return { kind: 'ignored', eventId, reason: 'malformed' }
      }
      return {
        kind: 'subscription',
        provider: 'paddle',
        eventId,
        status,
        subscriptionId,
        customerRef: asString(data?.customer_id),
        memberId: asString(asObject(data?.custom_data)?.memberId),
        currentPeriodEnd,
        occurredAt: asDate(event.occurred_at),
      }
    },
  }
}

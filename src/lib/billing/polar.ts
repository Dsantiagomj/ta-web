// Polar (primera opción, S5). Webhooks según Standard Webhooks:
// https://polar.sh/docs/integrate/webhooks/delivery (cabeceras `webhook-id`,
// `webhook-timestamp`, `webhook-signature`; firma `v1,<base64 HMAC-SHA256 de "id.ts.cuerpo">`;
// tolerancia de 5 minutos). Eventos: https://polar.sh/docs/integrate/webhooks/events.
// API: https://polar.sh/docs/api-reference/checkouts/create-session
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

const TOLERANCE_SECONDS = 5 * 60

export type PolarConfig = {
  accessToken: string
  webhookSecret: string
  server: 'production' | 'sandbox'
  fetch?: FetchLike
}

/**
 * Las claves posibles del secreto: los de después del 8 de septiembre de 2026 son Standard
 * Webhooks (base64 tras `whsec_`); los anteriores usan el texto entero como clave.
 */
function signingKeys(secret: string): Buffer[] {
  const keys = [Buffer.from(secret, 'utf8')]
  if (secret.startsWith('whsec_')) keys.unshift(Buffer.from(secret.slice(6), 'base64'))
  return keys
}

/** Estado de Polar al estado de ENT-1; null si es un estado que no concede ni quita nada. */
function mapStatus(status: unknown, cancelAtPeriodEnd: unknown): EntitlementStatus | null {
  switch (status) {
    case 'active':
    case 'trialing':
      return cancelAtPeriodEnd === true ? 'canceled' : 'active'
    case 'past_due':
    case 'unpaid':
      return 'past_due'
    case 'canceled':
      return 'canceled'
    default:
      return null
  }
}

export function createPolarAdapter(config: PolarConfig): BillingAdapter {
  const fetchImpl = config.fetch ?? fetch
  const base = config.server === 'sandbox' ? 'https://sandbox-api.polar.sh' : 'https://api.polar.sh'

  return {
    provider: 'polar',

    async createCheckout({ memberId, priceId, successUrl }) {
      const data = asObject(
        await requestJson('polar', fetchImpl, `${base}/v1/checkouts/`, {
          method: 'POST',
          token: config.accessToken,
          body: {
            products: [priceId],
            success_url: successUrl,
            external_customer_id: memberId,
            metadata: { memberId },
          },
        }),
      )
      return requireUrl('polar', data?.url)
    },

    async portalUrl({ memberId }) {
      const data = asObject(
        await requestJson('polar', fetchImpl, `${base}/v1/customer-sessions/`, {
          method: 'POST',
          token: config.accessToken,
          body: { external_customer_id: memberId },
        }),
      )
      return requireUrl('polar', data?.customer_portal_url)
    },

    async cancel({ subscriptionId }) {
      await requestJson(
        'polar',
        fetchImpl,
        `${base}/v1/subscriptions/${encodeURIComponent(subscriptionId)}`,
        { method: 'PATCH', token: config.accessToken, body: { cancel_at_period_end: true } },
      )
    },

    verifyWebhook({ headers, body, now = new Date() }: WebhookInput): WebhookVerification {
      const id = headers.get('webhook-id')
      const timestamp = headers.get('webhook-timestamp')
      const signatures = headers.get('webhook-signature')
      if (!id || !timestamp || !signatures) return { ok: false, reason: 'missing_headers' }

      const seconds = /^\d{1,15}$/.test(timestamp) ? Number(timestamp) : NaN
      if (Number.isNaN(seconds) || Math.abs(now.getTime() / 1000 - seconds) > TOLERANCE_SECONDS) {
        return { ok: false, reason: 'stale_timestamp' }
      }

      const signed = `${id}.${timestamp}.${body}`
      const expected = signingKeys(config.webhookSecret).map((key) =>
        createHmac('sha256', key).update(signed).digest(),
      )
      // Se recorren todas las firmas y claves sin cortar al primer acierto.
      let valid = false
      for (const entry of signatures.split(' ')) {
        const [version, value] = entry.split(',')
        if (version !== 'v1' || !value) continue
        const given = Buffer.from(value, 'base64')
        for (const digest of expected) valid = safeEqual(given, digest) || valid
      }
      return valid ? { ok: true, eventId: id } : { ok: false, reason: 'bad_signature' }
    },

    parseEvent(body, headerEventId): BillingEvent {
      const eventId = headerEventId
      const event = asObject(parseJson(body))
      const type = asString(event?.type)
      const data = asObject(event?.data)
      if (!event || !type) return { kind: 'ignored', eventId, reason: 'malformed' }

      const occurredAt = asDate(event.timestamp)
      const customer = asObject(data?.customer)
      const common = {
        kind: 'subscription' as const,
        provider: 'polar' as const,
        eventId,
        customerRef: asString(customer?.id),
        memberId: asString(customer?.external_id) ?? asString(asObject(data?.metadata)?.memberId),
      }

      if (type === 'order.refunded') {
        // Un reembolso parcial no quita el acceso; solo el total.
        const subscriptionId = asString(data?.subscription_id)
        if (data?.status !== 'refunded' || subscriptionId === null) {
          return { kind: 'ignored', eventId, reason: 'unknown_event' }
        }
        return {
          ...common,
          status: 'revoked',
          subscriptionId,
          currentPeriodEnd: null,
          occurredAt,
        }
      }

      if (!type.startsWith('subscription.')) {
        return { kind: 'ignored', eventId, reason: 'unknown_event' }
      }
      const subscriptionId = asString(data?.id)
      if (subscriptionId === null) return { kind: 'ignored', eventId, reason: 'malformed' }

      let status: EntitlementStatus | null
      switch (type) {
        case 'subscription.active':
          status = 'active'
          break
        case 'subscription.canceled':
          status = 'canceled'
          break
        case 'subscription.past_due':
          status = 'past_due'
          break
        case 'subscription.revoked':
          status = 'revoked'
          break
        case 'subscription.created':
        case 'subscription.updated':
        case 'subscription.uncanceled':
          status = mapStatus(data?.status, data?.cancel_at_period_end)
          break
        default:
          return { kind: 'ignored', eventId, reason: 'unknown_event' }
      }
      if (status === null) return { kind: 'ignored', eventId, reason: 'unsupported_status' }

      const currentPeriodEnd = asDate(data?.current_period_end)
      // Un fin ausente o ilegible con un estado que da acceso fallaría abierto (null = manual).
      if (status !== 'revoked' && currentPeriodEnd === null) {
        return { kind: 'ignored', eventId, reason: 'malformed' }
      }
      return { ...common, status, subscriptionId, currentPeriodEnd, occurredAt }
    },
  }
}

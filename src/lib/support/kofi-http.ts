// POST /api/apoyos/kofi: Ko-fi avisa de cada pago y aquí se convierte en 30 días de Premium. El
// cuerpo lleva el token de la cuenta de Torre; con otro no se lee nada más. Un aviso repetido
// contesta 200 sin hacer nada, y un fallo de la base, 500: Ko-fi puede volver a mandarlo.
import { createHash, timingSafeEqual } from 'node:crypto'

import { captureException } from '@sentry/nextjs'

import { readTextLimited } from '@/lib/http/body'
import { reply } from '@/lib/http/reply'
import { withoutValues } from '@/lib/members/db-error'
import type { RouteDeps } from '@/lib/members/route'
import { memberDb } from '@/lib/members/viewer'
import { alertSentry } from '@/lib/monitoring/alert'

import { kofiToken } from './config'
import { codeIn, readKofi } from './kofi'
import { emailKey, memberOfCode, memberOfEmail, receivePayment } from './payments'
import { DAY_MS, KOFI_KEEP_DAYS, reachesMinimum } from './rules'

const MAX_BODY_BYTES = 64 * 1024

const digest = (value: string) => createHash('sha256').update(value).digest()
const sameToken = (given: unknown, token: string) =>
  typeof given === 'string' && timingSafeEqual(digest(given), digest(token))

const ALERT_EVERY_MS = 60 * 60_000
const nextAlert = { 400: 0, 403: 0 }
const REFUSED = {
  400: 'Un aviso de Ko-fi no se puede leer',
  403: 'Un aviso de Ko-fi trae otro token: revisa KOFI_WEBHOOK_TOKEN',
}

/**
 * Rechaza un aviso. Con el token mal copiado o un formulario nuevo de Ko-fi se perderían todas las
 * donaciones sin que nadie lo viera: Sentry lo sabe. Cualquiera puede llamar aquí, así que avisa
 * como mucho una vez por hora y proceso, y la basura (400) no tapa un token equivocado (403).
 */
function refuse(status: 400 | 403, now: number): Response {
  if (now >= nextAlert[status]) {
    nextAlert[status] = now + ALERT_EVERY_MS
    alertSentry({
      message: REFUSED[status],
      level: 'warning',
      tags: { operation: 'support-kofi', status: String(status) },
      fingerprint: ['support-kofi', 'refused', String(status)],
    })
  }
  return reply(status)
}

function dataOf(body: string): Record<string, unknown> | null {
  try {
    const data: unknown = JSON.parse(new URLSearchParams(body).get('data') ?? '')
    return typeof data === 'object' && data !== null ? (data as Record<string, unknown>) : null
  } catch {
    return null
  }
}

export async function handleKofiWebhook(
  request: Request,
  deps: Pick<RouteDeps, 'db' | 'env' | 'now'> = {},
): Promise<Response> {
  const env = deps.env ? { ...process.env, ...deps.env } : process.env
  const token = kofiToken(env)
  if (!token) return reply(404)
  const body = await readTextLimited(request, MAX_BODY_BYTES)
  if (body === null) return reply(413)
  const data = dataOf(body)
  const now = new Date((deps.now ?? Date.now)())
  if (!data) return refuse(400, now.getTime())
  if (!sameToken(data.verification_token, token)) return refuse(403, now.getTime())

  const notice = readKofi(data)
  if (notice.kind === 'ignored') return reply(200)
  if (notice.kind === 'malformed') {
    // Alguien pagó y no se entiende: hay que mirarlo en Ko-fi.
    alertSentry({
      message: 'Un pago de Ko-fi no se entiende',
      level: 'error',
      tags: { operation: 'support-kofi' },
      fingerprint: ['support-kofi', 'malformed'],
    })
    return reply(400)
  }
  const reaches = reachesMinimum(notice.amountCents, notice.currency)
  if (reaches === false) return reply(200)

  try {
    const db = deps.db ?? (await memberDb())
    const code = codeIn(notice.message)
    // En otra moneda decide el panel: ni se busca la cuenta ni se guarda de quién es.
    const memberId = reaches
      ? ((code && (await memberOfCode(db, code))) ??
        (notice.email && (await memberOfEmail(db, notice.email))))
      : null
    await receivePayment(
      db,
      {
        source: 'kofi',
        ref: notice.ref,
        payerKey: reaches && notice.email ? emailKey(env, notice.email) : null,
        payerName: notice.name,
        amountCents: notice.amountCents,
        currency: notice.currency,
        paidAt: notice.paidAt ?? now,
        keepUntil: new Date(now.getTime() + KOFI_KEEP_DAYS * DAY_MS),
      },
      { memberId: memberId || null, now },
    )
    return reply(200)
  } catch (error) {
    captureException(withoutValues('No se pudo guardar un pago de Ko-fi', error), {
      tags: { operation: 'support-kofi' },
    })
    return reply(500)
  }
}

import { createHmac, randomUUID, timingSafeEqual } from 'node:crypto'

import { sql } from '@payloadcms/db-postgres/drizzle'

import { readTextLimited } from '@/lib/http/body'
import { alertSentry, type OperationalAlert } from '@/lib/monitoring/alert'

import { memberRateLimit } from './schema'
import { memberDb } from './viewer'

// OPS-4: el webhook de Resend (POST /api/correo/webhook). Los rebotes y las quejas pasan a Sentry
// con el tipo de evento, el tipo de rebote, el DOMINIO del destinatario y el tipo de correo; la
// dirección nunca sale de aquí. La firma es la de Svix, que usa Resend: HMAC-SHA256 de
// `${svix-id}.${svix-timestamp}.${cuerpo}` con la clave de `RESEND_WEBHOOK_SECRET` (`whsec_<base64>`).
type Env = Record<string, string | undefined>

const TOLERANCE_MS = 5 * 60 * 1000
const NO_STORE = 'private, no-store'
const MAX_BODY_BYTES = 256 * 1024
/** Cuánto recuerda la base una entrega: los reintentos de Resend llegan en minutos u horas. */
const DELIVERY_MEMORY_MS = 60 * 60 * 1000

function reply(status: number): Response {
  return new Response(null, { status, headers: { 'Cache-Control': NO_STORE } })
}

export interface VerifyInput {
  secret: string
  id: string
  timestamp: string
  signature: string
  body: string
  now: number
}

export function verifyWebhookSignature({
  secret,
  id,
  timestamp,
  signature,
  body,
  now,
}: VerifyInput): boolean {
  if (!secret.startsWith('whsec_')) return false
  const key = Buffer.from(secret.slice('whsec_'.length), 'base64')
  if (key.length === 0 || !/^\d{1,12}$/.test(timestamp)) return false
  if (Math.abs(now - Number(timestamp) * 1000) > TOLERANCE_MS) return false

  const expected = createHmac('sha256', key).update(`${id}.${timestamp}.${body}`).digest()
  let valid = false
  for (const candidate of signature.split(' ')) {
    const [version, value] = candidate.split(',')
    if (version !== 'v1' || !value) continue
    const given = Buffer.from(value, 'base64')
    // Se recorren todas, sin cortar, para no dar pistas por el tiempo.
    if (given.length === expected.length && timingSafeEqual(given, expected)) valid = true
  }
  return valid
}

const SAFE_WORD = /^[A-Za-z0-9_.-]{1,40}$/
const KINDS = new Set([
  'verification',
  'reset',
  'change-email',
  'change-email-confirm',
  'export-code',
  'delete-code',
])

function safeWord(value: unknown): string | undefined {
  return typeof value === 'string' && SAFE_WORD.test(value) ? value : undefined
}

function domainOf(to: unknown): string {
  const first = Array.isArray(to) ? to[0] : to
  if (typeof first !== 'string') return 'desconocido'
  const domain = first.slice(first.lastIndexOf('@') + 1).toLowerCase()
  return /^[a-z0-9-]{1,63}(\.[a-z0-9-]{1,63}){1,8}$/.test(domain) ? domain : 'desconocido'
}

function kindOf(tags: unknown): string | undefined {
  const entries = Array.isArray(tags)
    ? tags.map((tag) => [tag?.name, tag?.value])
    : tags && typeof tags === 'object'
      ? Object.entries(tags)
      : []
  const found = entries.find(([name]) => name === 'kind')?.[1]
  return typeof found === 'string' && KINDS.has(found) ? found : undefined
}

/** El aviso de Sentry de un evento de Resend, o `undefined` si no es un rebote ni una queja. */
export function alertFromEvent(event: unknown): OperationalAlert | undefined {
  if (!event || typeof event !== 'object') return undefined
  const { type, data } = event as { type?: unknown; data?: Record<string, unknown> }
  if (type !== 'email.bounced' && type !== 'email.complained') return undefined

  const bounce = (data?.bounce ?? {}) as Record<string, unknown>
  const bounceType = type === 'email.bounced' ? (safeWord(bounce.type) ?? 'desconocido') : undefined
  const domain = domainOf(data?.to)
  const kind = kindOf(data?.tags)
  const tags: Record<string, string> = {
    'correo.event': type,
    'correo.domain': domain,
    ...(bounceType ? { 'correo.bounce': bounceType } : {}),
    ...(kind ? { 'correo.kind': kind } : {}),
  }
  const subType = safeWord(bounce.subType)
  return {
    message:
      type === 'email.bounced'
        ? `Correo rebotado (${bounceType}) hacia ${domain}`
        : `Queja de spam de un correo hacia ${domain}`,
    level: type === 'email.bounced' && bounceType !== 'Permanent' ? 'warning' : 'error',
    tags,
    fingerprint: ['correo-webhook', type, bounceType ?? '-', domain],
    ...(subType ? { extra: { subType } } : {}),
  }
}

/**
 * Anota la entrega (`svix-id`) en `member_rate_limit` con la clave `email-webhook:<id>`; `false` si
 * ya estaba, o sea, un reintento de Resend. Una sola sentencia. Si la base falla, se avisa de más
 * antes que de menos (Sentry agrupa los avisos iguales).
 */
export async function claimDelivery(id: string, now: number): Promise<boolean> {
  try {
    const db = await memberDb()
    // Las filas de este prefijo que ya pasaron su hora se borran aquí mismo.
    await db.execute(
      sql`DELETE FROM member_rate_limit WHERE key LIKE 'email-webhook:%' AND last_request < ${now}`,
    )
    const rows = await db
      .insert(memberRateLimit)
      .values({
        id: randomUUID(),
        key: `email-webhook:${id}`,
        count: 1,
        lastRequest: now + DELIVERY_MEMORY_MS,
      })
      .onConflictDoNothing({ target: memberRateLimit.key })
      .returning({ id: memberRateLimit.id })
    return rows.length > 0
  } catch {
    // El aviso que sigue llega a Sentry igual; lo peor es que se repita.
    return true
  }
}

export interface WebhookDeps {
  env?: Env
  now?: () => number
  alert?: (alert: OperationalAlert) => void
  claim?: (id: string, now: number) => Promise<boolean>
}

export async function handleCorreoWebhook(
  request: Request,
  {
    env = process.env,
    now = Date.now,
    alert = alertSentry,
    claim = claimDelivery,
  }: WebhookDeps = {},
): Promise<Response> {
  const secret = env.RESEND_WEBHOOK_SECRET?.trim()
  if (!secret) return reply(404)
  // Un evento de Resend pesa unos pocos KB: antes de firmar no se lee más de 256 KB, anuncie
  // lo que anuncie el Content-Length (o aunque no venga).
  const body = await readTextLimited(request, MAX_BODY_BYTES)
  if (body === null) return reply(413)
  const id = request.headers.get('svix-id') ?? ''
  const timestamp = request.headers.get('svix-timestamp') ?? ''
  const signature = request.headers.get('svix-signature') ?? ''
  const at = now()
  if (!id || !verifyWebhookSignature({ secret, id, timestamp, signature, body, now: at })) {
    return reply(401)
  }

  let event: unknown
  try {
    event = JSON.parse(body)
  } catch {
    return reply(400)
  }
  const outgoing = alertFromEvent(event)
  if (outgoing && (await claim(id, at))) alert(outgoing)
  return reply(200)
}

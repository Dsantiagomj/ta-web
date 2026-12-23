// Los manejadores de POST /api/cuenta/codigo, POST /api/cuenta/exportar y POST /api/cuenta/borrar
// (AUTH-11, SA-03). Exportar y borrar piden un código de un solo uso que llega al correo de la
// cuenta (`account-code.ts`): una sesión sola no basta. Orden de las comprobaciones, de la más
// barata a la más cara: cuentas encendidas (404), Origin (403), sesión (401), límite de
// peticiones (429), cuerpo (415, 413, 400), correo escrito al borrar (400), código (429, 403) y,
// al fin, la acción. Ninguna respuesta se guarda en una caché. Las pruebas reciben la sesión y
// la base.
//
// El cobro de la suscripción queda fuera: con Premium en pausa (S13) no hay nada que cancelar
// en el proveedor, y PAY-1 no se llama desde aquí. Cuando se reanude, la cancelación va antes de
// `deleteAccountData`.
import { createHmac } from 'node:crypto'

import { sql } from '@payloadcms/db-postgres/drizzle'
import { boardRateKeys } from '@/lib/board/rules'
import { commentRateKeys } from '@/lib/comments/rules'
import { readTextLimited } from '@/lib/http/body'
import { tradeRateKeys } from '@/lib/trades/rules'
import { captureException, captureMessage } from '@sentry/nextjs'

import {
  accountCodeStands,
  consumeAccountCode,
  dropAccountCode,
  isAccountCodeAction,
  newAccountCode,
  prepareAccountCode,
  saveAccountCode,
  type AccountCodeAction,
  type AccountCodeTarget,
} from './account-code'
import { deleteAccountData, exportAccountData, memberExists } from './account-data'
import { MEMBER_SESSION_COOKIE, PER_EMAIL_LIMITS, memberAuthOptions, getMemberAuth } from './auth'
import { deviceHmac } from './devices'
import { sendMemberEmail } from './email'
import { membersEnabled } from './flags'
import { replyToFailure } from './gone'
import { memberRateLimit } from './schema'
import { HINT_OFF } from './session-hint'
import { memberDb, type Drizzle } from './viewer'

type Env = Record<string, string | undefined>

/** Lo que estas rutas piden a Better Auth: la sesión. */
export type AccountAuth = {
  api: {
    getSession(context: { headers: Headers; query?: { disableCookieCache?: boolean } }): Promise<{
      user: { id: string; email: string }
    } | null>
  }
}

export type AccountDeps = {
  auth?: AccountAuth
  db?: Drizzle
  /** El reloj en ms, para las pruebas. */
  now?: () => number
  env?: Env
}

const NO_STORE = 'private, no-store'
/** Exportar: una descarga por minuto en ráfaga corta; borrar: pocos intentos. */
export const EXPORT_LIMIT = { max: 5, windowMs: 60_000 } as const
export const DELETE_LIMIT = { max: 5, windowMs: 10 * 60_000 } as const
/**
 * Códigos: pocos correos seguidos y pocos al día por miembro (cada uno gasta cuota de Resend), y
 * pocos intentos de escribirlo, seguidos y al día, juntando exportar y borrar. El tope del día
 * acota cuántas cifras se pueden probar en total, ventana corta tras ventana corta.
 */
export const CODE_SEND_LIMIT = { max: 3, windowMs: 10 * 60_000 } as const
export const CODE_SEND_DAILY_LIMIT = { max: 10, windowMs: 24 * 60 * 60_000 } as const
export const CODE_CHECK_LIMIT = { max: 5, windowMs: 10 * 60_000 } as const
export const CODE_CHECK_DAILY_LIMIT = { max: 20, windowMs: 24 * 60 * 60_000 } as const
const MAX_BODY_BYTES = 4 * 1024

function reply(status: number, body?: unknown, extra: Record<string, string> = {}): Response {
  const headers = { 'Cache-Control': NO_STORE, ...extra }
  return body === undefined
    ? new Response(null, { status, headers })
    : Response.json(body, { status, headers })
}

function rateLimited(limit: { windowMs: number }): Response {
  return reply(429, { error: 'rate_limited' }, { 'Retry-After': String(limit.windowMs / 1000) })
}

function siteOrigin(request: Request, env: Env): string {
  return new URL(memberAuthOptions(env).baseURL ?? request.url).origin
}

/** Un POST vale solo si su Origin es el del sitio: sin Origin o con otro, no (CSRF). */
function originIsOurs(request: Request, env: Env): boolean {
  const origin = request.headers.get('origin')
  return origin !== null && origin === siteOrigin(request, env)
}

/**
 * Las cookies de sesión de Better Auth, caducadas (con y sin el prefijo `__Secure-` de https).
 * Se mandan al borrar la cuenta y al contestar 401 a un POST de borrado: un navegador con la
 * cookie de una cuenta que ya no existe deja de enviarla.
 */
export function expiredSessionCookies(): string[] {
  const names = [MEMBER_SESSION_COOKIE, 'ta-session-data', 'ta-dont-remember']
  const session = names.flatMap((name) => [
    `${name}=; Path=/; Max-Age=0; HttpOnly; SameSite=Lax`,
    `__Secure-${name}=; Path=/; Max-Age=0; HttpOnly; SameSite=Lax; Secure`,
  ])
  // Y el indicio que leen las páginas (session-hint.ts): sin sesión no hay nada que preguntar.
  return [...session, HINT_OFF]
}

function withCookies(response: Response, cookies: string[]): Response {
  for (const cookie of cookies) response.headers.append('Set-Cookie', cookie)
  return response
}

/**
 * Cuenta un uso en `member_rate_limit` (ventana fija); `false` si se pasó. `last_request` guarda
 * el fin de la ventana, no el uso: Better Auth borra de esa tabla lo que quedó atrás más de su
 * ventana más larga (una hora), y así nunca se lleva un contador vigente, dure lo que dure.
 */
export async function takeLimit(
  db: Drizzle,
  key: string,
  limit: { max: number; windowMs: number },
  now: number,
): Promise<boolean> {
  const expired = sql`${memberRateLimit.lastRequest} <= ${now}`
  const windowEnd = now + limit.windowMs
  const [row] = await db
    .insert(memberRateLimit)
    .values({ id: crypto.randomUUID(), key, count: 1, lastRequest: windowEnd })
    .onConflictDoUpdate({
      target: memberRateLimit.key,
      set: {
        count: sql`case when ${expired} then 1 else ${memberRateLimit.count} + 1 end`,
        lastRequest: sql`case when ${expired} then ${windowEnd}::bigint else ${memberRateLimit.lastRequest} end`,
      },
    })
    .returning({ count: memberRateLimit.count })
  return (row?.count ?? 1) <= limit.max
}

type Who = { memberId: string; email: string }

/** Lo común a las tres rutas: sesión de verdad (sin caché de cookie) y miembro vivo. */
async function whoIs(request: Request, deps: AccountDeps, db: Drizzle): Promise<Who | null> {
  const auth = deps.auth ?? ((await getMemberAuth()) as unknown as AccountAuth)
  // Sin la caché de la cookie: borrar o descargar no se fía de una sesión cerrada hace minutos.
  const session = await auth.api.getSession({
    headers: request.headers,
    query: { disableCookieCache: true },
  })
  if (!session || !(await memberExists(db, session.user.id))) return null
  return { memberId: session.user.id, email: session.user.email }
}

/**
 * El cuerpo JSON de un objeto, sin leer más de `MAX_BODY_BYTES` (SA-05): la respuesta de error
 * (415, 413 o 400) o el objeto.
 */
async function readJsonObject(request: Request): Promise<Response | Record<string, unknown>> {
  if (!request.headers.get('content-type')?.toLowerCase().startsWith('application/json')) {
    return reply(415)
  }
  const text = await readTextLimited(request, MAX_BODY_BYTES)
  if (text === null) return reply(413, { error: 'too_large' })
  let body: unknown
  try {
    body = JSON.parse(text)
  } catch {
    return reply(400, { error: 'invalid_json' })
  }
  if (typeof body !== 'object' || body === null || Array.isArray(body)) {
    return reply(400, { error: 'invalid_body' })
  }
  return body as Record<string, unknown>
}

function codeTarget(who: Who, action: AccountCodeAction, env: Env): AccountCodeTarget {
  const secret = memberAuthOptions(env).secret
  if (!secret) throw new Error('Sin BETTER_AUTH_SECRET no hay códigos de cuenta')
  return { memberId: who.memberId, action, secret }
}

/**
 * Comprueba y gasta el código de la acción: `null` si vale, o la respuesta de error. Cada
 * intento cuenta en `account-code-check` y `account-code-check-day`, valga o no.
 */
async function checkCode(
  db: Drizzle,
  who: Who,
  action: AccountCodeAction,
  body: Record<string, unknown>,
  env: Env,
  now: number,
): Promise<Response | null> {
  const { code, challenge } = body
  if (typeof code !== 'string' || typeof challenge !== 'string') {
    return reply(400, { error: 'invalid_body' })
  }
  if (!(await takeLimit(db, `account-code-check:${who.memberId}`, CODE_CHECK_LIMIT, now))) {
    return rateLimited(CODE_CHECK_LIMIT)
  }
  const daily = `account-code-check-day:${who.memberId}`
  if (!(await takeLimit(db, daily, CODE_CHECK_DAILY_LIMIT, now))) {
    return rateLimited(CODE_CHECK_DAILY_LIMIT)
  }
  const target = codeTarget(who, action, env)
  if (!(await consumeAccountCode(db, target, { code: code.trim(), challenge }, now))) {
    return reply(403, { error: 'code_invalid' })
  }
  return null
}

/**
 * POST /api/cuenta/codigo con `{ action: 'export' | 'delete' }`: manda un código nuevo al correo
 * de la cuenta y contesta `{ challenge }`. El código no sale nunca en la respuesta.
 */
export async function handleCodePost(request: Request, deps: AccountDeps = {}): Promise<Response> {
  const env = deps.env ?? process.env
  if (!membersEnabled(process.env)) return reply(404)
  try {
    if (!originIsOurs(request, env)) return reply(403)
    const now = (deps.now ?? Date.now)()
    const db = deps.db ?? (await memberDb())
    const who = await whoIs(request, deps, db)
    if (!who) return reply(401)
    if (!(await takeLimit(db, `account-code-send:${who.memberId}`, CODE_SEND_LIMIT, now))) {
      return rateLimited(CODE_SEND_LIMIT)
    }
    const daily = `account-code-send-day:${who.memberId}`
    if (!(await takeLimit(db, daily, CODE_SEND_DAILY_LIMIT, now))) {
      return rateLimited(CODE_SEND_DAILY_LIMIT)
    }
    const body = await readJsonObject(request)
    if (body instanceof Response) return body
    if (!isAccountCodeAction(body.action)) return reply(400, { error: 'invalid_body' })
    const target = codeTarget(who, body.action, env)
    const fresh = newAccountCode()
    // Primero se guarda, para que nunca llegue un código que no vale. El que el miembro ya tenía
    // sigue valiendo hasta que el correo del nuevo sale. Nadie puede probar antes el nuevo: su
    // testigo va en esta respuesta.
    if (!(await prepareAccountCode(db, target, fresh, now))) return reply(401)
    try {
      await sendMemberEmail({ to: who.email, kind: `${body.action}-code`, code: fresh.code })
    } catch (error) {
      await dropAccountCode(db, target, fresh).catch(captureException)
      throw error
    }
    try {
      if (!(await saveAccountCode(db, target, fresh, now))) return reply(401)
    } catch (error) {
      // El código ya llegó y vale desde antes de salir, salvo que otra petición lo quitara mientras
      // tanto: entonces hay que pedir otro. Si tampoco se puede mirar, se da por bueno.
      if (!(await accountCodeStands(db, target, fresh).catch(() => true))) throw error
      captureException(error)
    }
    return reply(200, { challenge: fresh.challenge })
  } catch (error) {
    return replyToFailure(error, reply, request, deps)
  }
}

/** POST /api/cuenta/exportar con `{ code, challenge }`: el archivo JSON con los datos del miembro. */
export async function handleExportPost(
  request: Request,
  deps: AccountDeps = {},
): Promise<Response> {
  const env = deps.env ?? process.env
  if (!membersEnabled(process.env)) return reply(404)
  try {
    if (!originIsOurs(request, env)) return reply(403)
    const now = (deps.now ?? Date.now)()
    const db = deps.db ?? (await memberDb())
    const who = await whoIs(request, deps, db)
    if (!who) return reply(401)
    if (!(await takeLimit(db, `account-export:${who.memberId}`, EXPORT_LIMIT, now))) {
      return rateLimited(EXPORT_LIMIT)
    }
    const body = await readJsonObject(request)
    if (body instanceof Response) return body
    const refused = await checkCode(db, who, 'export', body, env, now)
    if (refused) return refused
    const data = await exportAccountData(db, who.memberId, new Date(now))
    if (!data) return reply(401)
    const day = new Date(now).toISOString().slice(0, 10)
    return new Response(`${JSON.stringify(data, null, 2)}\n`, {
      status: 200,
      headers: {
        'Content-Type': 'application/json; charset=utf-8',
        'Content-Disposition': `attachment; filename="torrente-arcano-mis-datos-${day}.json"`,
        'Cache-Control': NO_STORE,
        'X-Content-Type-Options': 'nosniff',
      },
    })
  } catch (error) {
    return replyToFailure(error, reply, request, deps)
  }
}

/** Los contadores de límite de este miembro: los suyos y los que Better Auth guarda por correo. */
function rateKeysOf(memberId: string, email: string, env: Env): string[] {
  const keys = [
    `progress:${memberId}`,
    `account-export:${memberId}`,
    `account-delete:${memberId}`,
    `account-code-send:${memberId}`,
    `account-code-send-day:${memberId}`,
    `account-code-check:${memberId}`,
    `account-code-check-day:${memberId}`,
    `avatar:${memberId}`,
    `saved-guides:${memberId}`,
    ...commentRateKeys(memberId),
    ...boardRateKeys(memberId),
    ...tradeRateKeys(memberId),
  ]
  const secret = memberAuthOptions(env).secret
  if (secret) {
    const hmac = createHmac('sha256', secret).update(email.trim().toLowerCase()).digest('hex')
    for (const rule of Object.values(PER_EMAIL_LIMITS)) keys.push(`${rule.prefix}:${hmac}`)
  }
  return keys
}

/** POST /api/cuenta/borrar con `{ email, code, challenge }`: borra la cuenta y todo lo suyo. */
export async function handleDeletePost(
  request: Request,
  deps: AccountDeps = {},
): Promise<Response> {
  const env = deps.env ?? process.env
  if (!membersEnabled(process.env)) return reply(404)
  try {
    if (!originIsOurs(request, env)) return reply(403)
    const now = (deps.now ?? Date.now)()
    const db = deps.db ?? (await memberDb())
    const who = await whoIs(request, deps, db)
    // Una repetición tras borrar llega sin sesión: se contesta como a cualquiera sin sesión y se
    // caducan las cookies que el navegador aún lleve.
    if (!who) return withCookies(reply(401), expiredSessionCookies())

    if (!(await takeLimit(db, `account-delete:${who.memberId}`, DELETE_LIMIT, now))) {
      return rateLimited(DELETE_LIMIT)
    }
    const body = await readJsonObject(request)
    if (body instanceof Response) return body
    const { email } = body
    if (typeof email !== 'string') return reply(400, { error: 'invalid_body' })
    if (email.trim().toLowerCase() !== who.email.trim().toLowerCase()) {
      return reply(400, { error: 'email_mismatch' })
    }
    const refused = await checkCode(db, who, 'delete', body, env, now)
    if (refused) return refused

    const { secret } = memberAuthOptions(env)
    await deleteAccountData(db, {
      memberId: who.memberId,
      email: who.email,
      emailHash: secret && deviceHmac(secret, 'email', who.email.trim().toLowerCase()),
      rateKeys: rateKeysOf(who.memberId, who.email, env),
    })
    // Sin id, sin correo ni nombre: solo que ocurrió (SEC-4).
    captureMessage('account_deleted', 'info')
    return withCookies(reply(200, { deleted: true }), expiredSessionCookies())
  } catch (error) {
    return replyToFailure(error, reply, request, deps)
  }
}

// Los manejadores de GET /api/cuenta/exportar y POST /api/cuenta/borrar (AUTH-11). Orden de las
// comprobaciones, de la más barata a la más cara: cuentas encendidas (404), Origin en el POST
// (403), sesión (401), límite de peticiones (429), cuerpo (415, 413, 400), correo escrito (400),
// reautenticación (400, 403) y, al fin, el borrado. Ninguna respuesta se guarda en una caché.
// Las pruebas reciben la sesión y la base.
//
// El cobro de la suscripción queda fuera: con Premium en pausa (S13) no hay nada que cancelar
// en el proveedor, y PAY-1 no se llama desde aquí. Cuando se reanude, la cancelación va antes de
// `deleteAccountData`.
import { createHmac } from 'node:crypto'

import { sql } from '@payloadcms/db-postgres/drizzle'
import { commentRateKeys } from '@/lib/comments/rules'
import { captureException, captureMessage } from '@sentry/nextjs'

import { deleteAccountData, exportAccountData, memberExists, passwordHashOf } from './account-data'
import { MEMBER_SESSION_COOKIE, PER_EMAIL_LIMITS, memberAuthOptions, getMemberAuth } from './auth'
import { membersEnabled } from './flags'
import { memberRateLimit } from './schema'
import { memberDb, type Drizzle } from './viewer'

type Env = Record<string, string | undefined>

/** Lo que estas rutas piden a Better Auth: la sesión y verificar una contraseña. */
export type AccountAuth = {
  api: {
    getSession(context: { headers: Headers; query?: { disableCookieCache?: boolean } }): Promise<{
      session: { createdAt: Date | string }
      user: { id: string; email: string }
    } | null>
  }
  $context: Promise<{
    password: { verify(data: { hash: string; password: string }): Promise<boolean> }
  }>
}

export type AccountDeps = {
  auth?: AccountAuth
  db?: Drizzle
  /** El reloj en ms, para las pruebas. */
  now?: () => number
  env?: Env
}

const NO_STORE = 'private, no-store'
/** Una sesión más vieja que esto no basta para borrar la cuenta si no hay contraseña que pedir. */
export const REAUTH_WINDOW_MS = 10 * 60_000
/** Exportar: una descarga por minuto en ráfaga corta; borrar: pocos intentos (adivinar la clave). */
export const EXPORT_LIMIT = { max: 5, windowMs: 60_000 } as const
export const DELETE_LIMIT = { max: 5, windowMs: 10 * 60_000 } as const
const MAX_BODY_BYTES = 4 * 1024

function reply(status: number, body?: unknown, extra: Record<string, string> = {}): Response {
  const headers = { 'Cache-Control': NO_STORE, ...extra }
  return body === undefined
    ? new Response(null, { status, headers })
    : Response.json(body, { status, headers })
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
  return names.flatMap((name) => [
    `${name}=; Path=/; Max-Age=0; HttpOnly; SameSite=Lax`,
    `__Secure-${name}=; Path=/; Max-Age=0; HttpOnly; SameSite=Lax; Secure`,
  ])
}

function withCookies(response: Response, cookies: string[]): Response {
  for (const cookie of cookies) response.headers.append('Set-Cookie', cookie)
  return response
}

/** Cuenta un uso en `member_rate_limit` (ventana fija); `false` si se pasó. */
export async function takeLimit(
  db: Drizzle,
  key: string,
  limit: { max: number; windowMs: number },
  now: number,
): Promise<boolean> {
  const expired = sql`${memberRateLimit.lastRequest} <= ${now - limit.windowMs}`
  const [row] = await db
    .insert(memberRateLimit)
    .values({ id: crypto.randomUUID(), key, count: 1, lastRequest: now })
    .onConflictDoUpdate({
      target: memberRateLimit.key,
      set: {
        count: sql`case when ${expired} then 1 else ${memberRateLimit.count} + 1 end`,
        lastRequest: sql`case when ${expired} then ${now}::bigint else ${memberRateLimit.lastRequest} end`,
      },
    })
    .returning({ count: memberRateLimit.count })
  return (row?.count ?? 1) <= limit.max
}

type Who = { memberId: string; email: string; sessionCreatedAt: number }

/** Lo común a los dos métodos: sesión de verdad (sin caché de cookie) y miembro vivo. */
async function whoIs(
  request: Request,
  deps: AccountDeps,
  db: Drizzle,
): Promise<{ who: Who; auth: AccountAuth } | null> {
  const auth = deps.auth ?? ((await getMemberAuth()) as unknown as AccountAuth)
  // Sin la caché de la cookie: borrar o descargar no se fía de una sesión cerrada hace minutos.
  const session = await auth.api.getSession({
    headers: request.headers,
    query: { disableCookieCache: true },
  })
  if (!session || !(await memberExists(db, session.user.id))) return null
  return {
    who: {
      memberId: session.user.id,
      email: session.user.email,
      sessionCreatedAt: new Date(session.session.createdAt).getTime(),
    },
    auth,
  }
}

export async function handleExportGet(request: Request, deps: AccountDeps = {}): Promise<Response> {
  if (!membersEnabled(process.env)) return reply(404)
  try {
    const now = (deps.now ?? Date.now)()
    const db = deps.db ?? (await memberDb())
    const found = await whoIs(request, deps, db)
    if (!found) return reply(401)
    const { memberId } = found.who
    if (!(await takeLimit(db, `account-export:${memberId}`, EXPORT_LIMIT, now))) {
      return reply(
        429,
        { error: 'rate_limited' },
        { 'Retry-After': String(EXPORT_LIMIT.windowMs / 1000) },
      )
    }
    const data = await exportAccountData(db, memberId, new Date(now))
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
    captureException(error)
    return reply(500)
  }
}

/** El cuerpo como texto, sin leer más de `MAX_BODY_BYTES`: `null` si se pasa. */
async function readBody(request: Request): Promise<string | null> {
  const declared = request.headers.get('content-length')
  if (declared !== null && Number(declared) > MAX_BODY_BYTES) return null
  const text = await request.text()
  return Buffer.byteLength(text) > MAX_BODY_BYTES ? null : text
}

/** Los contadores de límite de este miembro: los suyos y los que Better Auth guarda por correo. */
function rateKeysOf(memberId: string, email: string, env: Env): string[] {
  const keys = [
    `progress:${memberId}`,
    `account-export:${memberId}`,
    `account-delete:${memberId}`,
    `avatar:${memberId}`,
    `saved-guides:${memberId}`,
    ...commentRateKeys(memberId),
  ]
  const secret = memberAuthOptions(env).secret
  if (secret) {
    const hmac = createHmac('sha256', secret).update(email.trim().toLowerCase()).digest('hex')
    for (const rule of Object.values(PER_EMAIL_LIMITS)) keys.push(`${rule.prefix}:${hmac}`)
  }
  return keys
}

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
    const found = await whoIs(request, deps, db)
    // Una repetición tras borrar llega sin sesión: se contesta como a cualquiera sin sesión y se
    // caducan las cookies que el navegador aún lleve.
    if (!found) return withCookies(reply(401), expiredSessionCookies())
    const { who, auth } = found

    if (!(await takeLimit(db, `account-delete:${who.memberId}`, DELETE_LIMIT, now))) {
      return reply(
        429,
        { error: 'rate_limited' },
        { 'Retry-After': String(DELETE_LIMIT.windowMs / 1000) },
      )
    }

    if (!request.headers.get('content-type')?.toLowerCase().startsWith('application/json')) {
      return reply(415)
    }
    const text = await readBody(request)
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
    const { email, password } = body as { email?: unknown; password?: unknown }
    if (typeof email !== 'string') return reply(400, { error: 'invalid_body' })
    if (email.trim().toLowerCase() !== who.email.trim().toLowerCase()) {
      return reply(400, { error: 'email_mismatch' })
    }

    // Con contraseña, se pide y se comprueba con la función de Better Auth. Sin ella (solo
    // Google o Discord), una sesión abierta hace poco hace de reautenticación.
    const hash = await passwordHashOf(db, who.memberId)
    if (hash) {
      if (typeof password !== 'string' || password.length === 0) {
        return reply(400, { error: 'password_required' })
      }
      const { password: tools } = await auth.$context
      if (!(await tools.verify({ hash, password }))) return reply(403, { error: 'wrong_password' })
    } else if (now - who.sessionCreatedAt > REAUTH_WINDOW_MS) {
      return reply(403, { error: 'reauth_required' })
    }

    await deleteAccountData(db, {
      memberId: who.memberId,
      email: who.email,
      rateKeys: rateKeysOf(who.memberId, who.email, env),
    })
    // Sin id, sin correo ni nombre: solo que ocurrió (SEC-4).
    captureMessage('account_deleted', 'info')
    return withCookies(reply(200, { deleted: true }), expiredSessionCookies())
  } catch (error) {
    captureException(error)
    return reply(500)
  }
}

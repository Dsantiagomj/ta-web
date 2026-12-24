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

import { boardRateKeys } from '@/lib/board/rules'
import { commentRateKeys } from '@/lib/comments/rules'
import { readJsonBody } from '@/lib/http/json'
import { NO_STORE, reply } from '@/lib/http/reply'
import { SAVED_GUIDES_LIMIT } from '@/lib/saved-guides/http'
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
import { deleteAccountData, exportAccountData } from './account-data'
import { MEMBER_SESSION_COOKIE, PER_EMAIL_LIMITS, memberAuthOptions } from './auth'
import { AVATAR_LIMIT } from './avatar-http'
import { deviceHmac } from './devices'
import { sendMemberEmail } from './email'
import { SHARED_LIMIT, overLimit } from './rate-limit'
import { memberRoute, type RouteContext, type RouteDeps } from './route'
import { HINT_OFF } from './session-hint'
import type { Drizzle } from './viewer'

export type AccountDeps = RouteDeps

/** Exportar: una descarga por minuto en ráfaga corta; borrar: pocos intentos. */
export const EXPORT_LIMIT = { key: 'account-export', max: 5, windowMs: 60_000 } as const
export const DELETE_LIMIT = { key: 'account-delete', max: 5, windowMs: 10 * 60_000 } as const
/**
 * Códigos: pocos correos seguidos y pocos al día por miembro (cada uno gasta cuota de Resend), y
 * pocos intentos de escribirlo, seguidos y al día, juntando exportar y borrar. El tope del día
 * acota cuántas cifras se pueden probar en total, ventana corta tras ventana corta.
 */
export const CODE_SEND_LIMIT = { key: 'account-code-send', max: 3, windowMs: 10 * 60_000 } as const
export const CODE_SEND_DAILY_LIMIT = {
  key: 'account-code-send-day',
  max: 10,
  windowMs: 24 * 60 * 60_000,
} as const
export const CODE_CHECK_LIMIT = {
  key: 'account-code-check',
  max: 5,
  windowMs: 10 * 60_000,
} as const
export const CODE_CHECK_DAILY_LIMIT = {
  key: 'account-code-check-day',
  max: 20,
  windowMs: 24 * 60 * 60_000,
} as const
const MAX_BODY_BYTES = 4 * 1024

// Sin la caché de la cookie: borrar o descargar no se fía de una sesión cerrada hace minutos.
const ACCOUNT = { origin: true, freshSession: true }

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

// El tablero y los intercambios lo importan de aquí.
export { takeLimit } from './rate-limit'

type Env = RouteContext['env']
type Who = Pick<RouteContext['viewer'], 'memberId' | 'email'>

/** El cuerpo JSON de un objeto, sin leer más de `MAX_BODY_BYTES` (SA-05), o la respuesta de error. */
const readJsonObject = (request: Request) => readJsonBody(request, { maxBytes: MAX_BODY_BYTES })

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
  const refused =
    (await overLimit(db, who.memberId, CODE_CHECK_LIMIT, now)) ??
    (await overLimit(db, who.memberId, CODE_CHECK_DAILY_LIMIT, now))
  if (refused) return refused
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
export function handleCodePost(request: Request, deps: AccountDeps = {}): Promise<Response> {
  return memberRoute(
    request,
    deps,
    { ...ACCOUNT, limit: CODE_SEND_LIMIT },
    async ({ db, viewer: who, now, env }) => {
      const refused = await overLimit(db, who.memberId, CODE_SEND_DAILY_LIMIT, now)
      if (refused) return refused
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
    },
  )
}

/** POST /api/cuenta/exportar con `{ code, challenge }`: el archivo JSON con los datos del miembro. */
export function handleExportPost(request: Request, deps: AccountDeps = {}): Promise<Response> {
  return memberRoute(
    request,
    deps,
    { ...ACCOUNT, limit: EXPORT_LIMIT },
    async ({ db, viewer: who, now, env }) => {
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
    },
  )
}

const MEMBER_LIMITS = [
  SHARED_LIMIT,
  EXPORT_LIMIT,
  DELETE_LIMIT,
  CODE_SEND_LIMIT,
  CODE_SEND_DAILY_LIMIT,
  CODE_CHECK_LIMIT,
  CODE_CHECK_DAILY_LIMIT,
  AVATAR_LIMIT,
  SAVED_GUIDES_LIMIT,
]

/** Los contadores de límite de este miembro: los suyos y los que Better Auth guarda por correo. */
function rateKeysOf(memberId: string, email: string, env: Env): string[] {
  const keys = [
    ...MEMBER_LIMITS.map(({ key }) => `${key}:${memberId}`),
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
export function handleDeletePost(request: Request, deps: AccountDeps = {}): Promise<Response> {
  // Una repetición tras borrar llega sin sesión: se contesta como a cualquiera sin sesión y se
  // caducan las cookies que el navegador aún lleve.
  const signedOut = () => withCookies(reply(401), expiredSessionCookies())
  const rules = { ...ACCOUNT, signedOut, limit: DELETE_LIMIT }
  return memberRoute(request, deps, rules, async ({ db, viewer: who, now, env }) => {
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
  })
}

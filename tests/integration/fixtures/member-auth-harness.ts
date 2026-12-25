import { createHash, randomInt, randomUUID } from 'node:crypto'

import { testUtils } from 'better-auth/plugins'
import type { Payload } from 'payload'
import { expect, vi } from 'vitest'

import { createMemberAuth, settleMemberBackgroundTasks } from '@/lib/members/auth'
import {
  setMemberEmailTransport,
  type MemberCodeEmail,
  type MemberCodeEmailKind,
  type MemberEmail,
  type MemberLinkEmail,
} from '@/lib/members/email'

// Lo común de las pruebas de correo y clave de los miembros (AUTH-3): una instancia de
// Better Auth con las opciones de la app, un transporte de correo que guarda lo enviado y
// una red falsa. Ninguna prueba sale a internet: `fetch` solo conoce a Turnstile y a
// haveibeenpwned, y cualquier otra dirección lanza.
export const SECRET = 'secreto-de-pruebas-de-integracion-de-miembros-0123456789'
export const ORIGIN = 'http://localhost:3000'
/** Los secretos de prueba de Cloudflare: el primero siempre aprueba y el segundo siempre rechaza. */
export const TURNSTILE_PASS = '1x0000000000000000000000000000000AA'
export const TURNSTILE_FAIL = '2x0000000000000000000000000000000AA'
export const GOOD_PASSWORD = 'una-clave-larga-y-limpia-7'
export const BREACHED_PASSWORD = 'clave-filtrada-12345'

export function authFor(
  payload: Payload,
  env: Record<string, string> = {},
  { now }: { now?: () => Date } = {},
) {
  return createMemberAuth(payload.db.drizzle, {
    env: {
      BETTER_AUTH_SECRET: SECRET,
      BETTER_AUTH_URL: ORIGIN,
      TURNSTILE_SECRET_KEY: TURNSTILE_PASS,
      // Todas las pruebas comparten base y día: el tope diario de registros (sign-up-cap.ts) lo
      // fijan solo las suyas.
      MEMBERS_EMAIL_SIGNUPS_PER_DAY: '1000000',
      // El regalo de Navidad depende del día de hoy: solo lo encienden sus pruebas.
      MEMBERS_GIFT_DISABLED: '1',
      ...env,
    },
    now,
    plugins: [testUtils()],
  })
}

export type HarnessAuth = ReturnType<typeof authFor>

/**
 * Una IP al azar de casi todo IPv4 (3700 millones): cada prueba cuenta sus propios límites, la
 * tabla conserva los contadores de las anteriores y una red repetida ya no es nueva para la
 * reserva del día (sign-up-cap.ts). Dentro de 10.0.0.0/8 podía repetirse alguna.
 */
export function freshIp(): string {
  return `${randomInt(1, 224)}.${randomInt(256)}.${randomInt(256)}.${randomInt(1, 255)}`
}

export function freshEmail(): string {
  return `miembro-${randomUUID()}@torrentearcano.test`
}

/** Guarda los correos que la app habría enviado, en orden. */
export function recordEmails() {
  const messages: MemberEmail[] = []
  setMemberEmailTransport(async (message) => {
    messages.push(message)
  })
  // Sin tipo, o con uno de enlace, son correos con `url`; con uno de código, con `code`.
  type Of<K> = K extends MemberCodeEmailKind ? MemberCodeEmail : MemberLinkEmail
  return {
    messages,
    to: <K extends MemberEmail['kind'] | undefined = undefined>(email: string, kind?: K) =>
      messages.filter((m) => m.to === email && (!kind || m.kind === kind)) as Of<K>[],
    stop: () => setMemberEmailTransport(undefined),
  }
}

/** Lo que un proveedor OAuth diría de quien entra: `verified` es el correo verificado. */
export type FakeOAuthProfile = {
  id: string
  email: string | null
  verified: boolean
  name?: string
}

function unsignedJwt(claims: Record<string, unknown>): string {
  const part = (value: unknown) => Buffer.from(JSON.stringify(value)).toString('base64url')
  return `${part({ alg: 'none', typ: 'JWT' })}.${part(claims)}.`
}

/**
 * `fetch` falso: Turnstile según el secreto, haveibeenpwned según la clave, y los dos
 * proveedores OAuth (AUTH-4 y AUTH-5): el intercambio del código y la ficha de usuario salen
 * del perfil que `oauthCallback` guarda en `oauth` con su propio código, así que varios
 * callbacks a la vez no se mezclan.
 * Nada más sale: cualquier otra dirección lanza.
 */
export function fakeNetwork() {
  const requested: string[] = []
  const oauth = new Map<string, FakeOAuthProfile>()
  const breachedHashes = new Set(
    [BREACHED_PASSWORD].map((password) =>
      createHash('sha1').update(password).digest('hex').toUpperCase(),
    ),
  )
  const spy = vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
    const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url
    requested.push(url)
    if (url === 'https://challenges.cloudflare.com/turnstile/v0/siteverify') {
      const body = JSON.parse(String(init?.body)) as { secret: string; response: string }
      const ok = body.secret === TURNSTILE_PASS && body.response !== 'rechazado'
      return Response.json(
        ok ? { success: true } : { success: false, 'error-codes': ['invalid-input-response'] },
      )
    }
    const range = /^https:\/\/api\.pwnedpasswords\.com\/range\/([0-9A-F]{5})$/.exec(url)
    if (range) {
      const lines = [...breachedHashes]
        .filter((hash) => hash.startsWith(range[1]!))
        .map((hash) => `${hash.slice(5)}:42`)
      return new Response([`0000000000000000000000000000000000A:0`, ...lines].join('\r\n'))
    }
    const code = new URLSearchParams(String(init?.body ?? '')).get('code') ?? ''
    if (url === 'https://oauth2.googleapis.com/token' && oauth.has(code)) {
      const { id, email, verified, name = 'Miembro de Google' } = oauth.get(code)!
      return Response.json({
        access_token: 'google-access-token',
        token_type: 'Bearer',
        expires_in: 3600,
        id_token: unsignedJwt({ sub: id, email, email_verified: verified, name }),
      })
    }
    if (url === 'https://discord.com/api/oauth2/token' && oauth.has(code)) {
      return Response.json({
        access_token: code,
        token_type: 'Bearer',
        expires_in: 3600,
        scope: 'identify email',
      })
    }
    // Better Auth escribe la ruta como `users/%40me`.
    const bearer = new Headers(init?.headers).get('authorization')?.replace('Bearer ', '') ?? ''
    if (url.startsWith('https://discord.com/api/users/') && oauth.has(bearer)) {
      const { id, email, verified, name = 'miembro-discord' } = oauth.get(bearer)!
      return Response.json({
        id,
        username: name,
        global_name: name,
        discriminator: '0',
        avatar: null,
        email,
        verified,
      })
    }
    throw new Error(`Prueba sin red: no se permite ${url}`)
  })
  return { requested, oauth, restore: () => spy.mockRestore() }
}

export function postJson(
  auth: HarnessAuth,
  path: string,
  body: unknown,
  {
    ip = freshIp(),
    captcha = 'token',
    headers = {},
  }: { ip?: string | null; captcha?: string | null; headers?: Record<string, string> } = {},
) {
  const out = new Headers({ origin: ORIGIN, 'content-type': 'application/json', ...headers })
  if (ip) out.set('cf-connecting-ip', ip)
  if (captcha) out.set('x-captcha-response', captcha)
  return settled(
    auth.handler(
      new Request(`${ORIGIN}/api/auth${path}`, {
        method: 'POST',
        headers: out,
        body: JSON.stringify(body),
      }),
    ),
  )
}

/**
 * La respuesta, después de que terminen los envíos de correo que Better Auth deja para luego
 * (`backgroundTasks` en auth.ts): así una prueba ve el correo en cuanto tiene la respuesta.
 */
async function settled(response: Promise<Response>): Promise<Response> {
  const result = await response
  await settleMemberBackgroundTasks()
  return result
}

/**
 * Registra con la casilla de términos marcada, como el formulario. `acceptTerms` en `options`
 * la cambia (`undefined` la quita del cuerpo) para probar el rechazo del servidor.
 */
export function signUp(
  auth: HarnessAuth,
  email: string,
  password = GOOD_PASSWORD,
  options?: Parameters<typeof postJson>[3] & { acceptTerms?: unknown },
) {
  const { acceptTerms: given, ...rest } = options ?? {}
  const acceptTerms = options && 'acceptTerms' in options ? given : true
  return postJson(auth, '/sign-up/email', { email, password, name: 'Miembro', acceptTerms }, rest)
}

/** Comprueba el estado; si es otro, el fallo enseña también el cuerpo, que dice quién rechazó. */
export async function expectStatus(pending: Response | Promise<Response>, status: number) {
  const response = await pending
  const body = response.status === status ? undefined : await response.clone().text()
  expect(response.status, body).toBe(status)
}

export function signIn(
  auth: HarnessAuth,
  email: string,
  password = GOOD_PASSWORD,
  options?: Parameters<typeof postJson>[3],
) {
  return postJson(auth, '/sign-in/email', { email, password }, { captcha: null, ...options })
}

/** Abre un enlace de un correo, como lo haría el navegador. */
export function follow(auth: HarnessAuth, url: string, headers: Record<string, string> = {}) {
  return settled(auth.handler(new Request(url, { headers })))
}

/** El valor de una cookie que el servidor acaba de poner, como `nombre=valor`. */
export function cookieFrom(response: Response, name: string): string | undefined {
  for (const line of response.headers.getSetCookie()) {
    const [pair] = line.split(';')
    if (pair?.startsWith(`${name}=`)) return pair
  }
  return undefined
}

/** Registra a un miembro y abre el enlace de verificación del correo. */
export async function registerVerified(
  auth: HarnessAuth,
  mail: ReturnType<typeof recordEmails>,
  email: string,
  password = GOOD_PASSWORD,
) {
  const created = await signUp(auth, email, password)
  if (created.status !== 200) throw new Error(`Registro con ${created.status}`)
  const [verification] = mail.to(email, 'verification')
  await follow(auth, verification!.url)
}

/**
 * Entra con un proveedor OAuth de punta a punta, sin red: pide el enlace de autorización,
 * comprueba a dónde manda, y abre el callback con el `state` y la cookie que el servidor
 * acaba de poner, como lo haría el navegador. `cookie` es la sesión de quien enlaza desde
 * su cuenta. Devuelve la respuesta del callback.
 */
export async function oauthCallback(
  auth: HarnessAuth,
  network: ReturnType<typeof fakeNetwork>,
  provider: 'google' | 'discord',
  profile: FakeOAuthProfile,
  { cookie, device }: { cookie?: string; device?: string } = {},
) {
  const code = randomUUID()
  network.oauth.set(code, profile)
  // `device` es el id de la cookie `ta-device` del navegador (devices.ts).
  const sent = [...(cookie ? [cookie] : []), ...(device ? [`ta-device=${device}`] : [])]
  const start = await postJson(
    auth,
    cookie ? '/link-social' : '/sign-in/social',
    { provider, callbackURL: '/cuenta', errorCallbackURL: '/error' },
    { captcha: null, headers: sent.length > 0 ? { cookie: sent.join('; ') } : {} },
  )
  if (start.status !== 200) return start
  const { url } = (await start.json()) as { url: string }
  const state = new URL(url).searchParams.get('state')
  const cookies = [...sent, ...start.headers.getSetCookie().map((c) => c.split(';')[0]!)]
  return settled(
    auth.handler(
      new Request(
        `${ORIGIN}/api/auth/callback/${provider}?code=${code}&state=${encodeURIComponent(state!)}`,
        { headers: { cookie: cookies.join('; '), 'cf-connecting-ip': freshIp() } },
      ),
    ),
  )
}

/** La URL a la que el servidor mandó al navegador (`location`), o undefined. */
export function redirectOf(response: Response): URL | undefined {
  const location = response.headers.get('location')
  return location ? new URL(location, ORIGIN) : undefined
}

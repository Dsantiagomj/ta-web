import { createHash, randomInt, randomUUID } from 'node:crypto'

import { testUtils } from 'better-auth/plugins'
import type { Payload } from 'payload'
import { vi } from 'vitest'

import { createMemberAuth, settleMemberBackgroundTasks } from '@/lib/members/auth'
import { setMemberEmailTransport, type MemberEmail } from '@/lib/members/email'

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

export function authFor(payload: Payload, env: Record<string, string> = {}) {
  return createMemberAuth(payload.db.drizzle, {
    env: {
      BETTER_AUTH_SECRET: SECRET,
      BETTER_AUTH_URL: ORIGIN,
      TURNSTILE_SECRET_KEY: TURNSTILE_PASS,
      ...env,
    },
    plugins: [testUtils()],
  })
}

export type HarnessAuth = ReturnType<typeof authFor>

/**
 * Una IP al azar de 10.0.0.0/8 (16 millones de valores): cada prueba cuenta sus propios
 * límites y la tabla conserva los contadores de las ejecuciones anteriores.
 */
export function freshIp(): string {
  return `10.${randomInt(256)}.${randomInt(256)}.${randomInt(1, 255)}`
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
  return {
    messages,
    to: (email: string, kind?: MemberEmail['kind']) =>
      messages.filter((m) => m.to === email && (!kind || m.kind === kind)),
    stop: () => setMemberEmailTransport(undefined),
  }
}

/** `fetch` falso: Turnstile según el secreto, haveibeenpwned según la clave, nada más. */
export function fakeNetwork() {
  const requested: string[] = []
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
    throw new Error(`Prueba sin red: no se permite ${url}`)
  })
  return { requested, restore: () => spy.mockRestore() }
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

export function signUp(
  auth: HarnessAuth,
  email: string,
  password = GOOD_PASSWORD,
  options?: Parameters<typeof postJson>[3],
) {
  return postJson(auth, '/sign-up/email', { email, password, name: 'Miembro' }, options)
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

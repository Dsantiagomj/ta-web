import { randomInt, randomUUID } from 'node:crypto'
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

import { expect, request, type APIRequestContext, type APIResponse } from '@playwright/test'

import { CUENTAS_E2E } from './cuentas-server'

// Lo común de las pruebas E2E de cuentas: un cliente HTTP con su propia IP (los límites de uso
// de /api/auth cuentan por IP y la base se reutiliza entre ejecuciones), los pasos del correo y
// la clave, y la lectura de los correos que el servidor deja en su carpeta.
export const ORIGIN = process.env.E2E_ACCOUNTS_URL!
export const SESSION_COOKIE = 'ta-session'
export const GOOD_PASSWORD = 'una-clave-larga-y-limpia-7q'

export type MailKind = 'verification' | 'reset' | 'change-email' | 'change-email-confirm'

/** Una IP al azar de 10.0.0.0/8, como la pondría Railway en X-Real-IP. */
export const freshIp = (): string => `10.${randomInt(256)}.${randomInt(256)}.${randomInt(1, 255)}`

export const freshEmail = (): string => `e2e-${randomUUID()}@torrentearcano.test`

/**
 * Un cliente nuevo: sin cookies, con el Origin del servidor (la comprobación de CSRF sigue
 * encendida) y una IP propia. `cookie` fija una sesión concreta, para probar una vieja.
 */
export async function newClient(
  playwright: { request: { newContext: typeof request.newContext } },
  { cookie, ip = freshIp() }: { cookie?: string; ip?: string } = {},
): Promise<APIRequestContext> {
  return playwright.request.newContext({
    baseURL: ORIGIN,
    extraHTTPHeaders: {
      origin: ORIGIN,
      'x-real-ip': ip,
      ...(cookie ? { cookie } : {}),
    },
  })
}

/** Los pasos de /api/auth que usan Turnstile llevan el token de relleno de Cloudflare. */
const captcha = { 'x-captcha-response': CUENTAS_E2E.turnstileToken }

export const signUp = (client: APIRequestContext, email: string, password = GOOD_PASSWORD) =>
  client.post('/api/auth/sign-up/email', {
    headers: captcha,
    data: { email, password, name: 'Aventurera de pruebas', acceptTerms: true },
  })

export const signIn = (client: APIRequestContext, email: string, password = GOOD_PASSWORD) =>
  client.post('/api/auth/sign-in/email', { data: { email, password } })

export const requestReset = (client: APIRequestContext, email: string) =>
  client.post('/api/auth/request-password-reset', {
    headers: captcha,
    data: { email, redirectTo: '/restablecer' },
  })

/** El valor de `ta-session=…` que el servidor puso en la respuesta, o undefined. */
export function sessionCookieOf(response: APIResponse): string | undefined {
  for (const { name, value } of response.headersArray()) {
    if (name.toLowerCase() !== 'set-cookie') continue
    const [pair] = value.split(';')
    if (pair?.startsWith(`${SESSION_COOKIE}=`) && pair !== `${SESSION_COOKIE}=`) return pair
  }
  return undefined
}

/**
 * Las cookies de un navegador que entró: la de sesión (`ta-session=…`, de `sessionCookieOf`) y el
 * indicio que /api/auth pone con ella (src/lib/site/session-hint.ts).
 */
export const memberCookies = (pair: string) => [
  { name: SESSION_COOKIE, value: pair.slice(SESSION_COOKIE.length + 1), url: ORIGIN },
  { name: 'ta-member', value: '1', url: ORIGIN },
]

export type Mail = { to: string; kind: MailKind; url: string }

/**
 * Un correo de la carpeta, o `undefined` si otro worker aún lo está escribiendo (el servidor
 * no lo escribe de forma atómica): la espera de `mailFor` lo vuelve a leer.
 */
function readMail(path: string): Mail | undefined {
  try {
    return JSON.parse(readFileSync(path, 'utf8')) as Mail
  } catch {
    return undefined
  }
}

/**
 * El correo `kind` para `to` en la carpeta del servidor. Better Auth lo envía después de
 * responder, así que se espera a que aparezca.
 */
export async function mailFor(to: string, kind: MailKind): Promise<Mail> {
  const dir = process.env.E2E_OUTBOX_DIR!
  let found: Mail | undefined
  await expect
    .poll(
      () => {
        found = readdirSync(dir)
          .sort()
          .map((file) => readMail(join(dir, file)))
          .find((mail) => mail?.to === to && mail.kind === kind)
        return found !== undefined
      },
      { message: `correo ${kind} para ${to}`, timeout: 15_000 },
    )
    .toBe(true)
  return found!
}

export type CodeMailKind = 'export-code' | 'delete-code'

/**
 * El código del último correo `kind` para `to` (SA-03), cuando ya hay `count` de ellos: cada
 * «Enviarme el código» manda uno nuevo y anula el anterior.
 */
export async function codeFor(to: string, kind: CodeMailKind, count = 1): Promise<string> {
  const dir = process.env.E2E_OUTBOX_DIR!
  let codes: string[] = []
  await expect
    .poll(
      () => {
        codes = readdirSync(dir)
          .sort()
          .map((file) => readMail(join(dir, file)) as { to: string; kind: string; code?: string })
          .filter((mail) => mail?.to === to && mail.kind === kind && mail.code)
          .map((mail) => mail.code!)
        return codes.length >= count
      },
      { message: `código ${kind} número ${count} para ${to}`, timeout: 15_000 },
    )
    .toBe(true)
  return codes.at(-1)!
}

/** Cuántos correos hay en la carpeta para esa dirección. */
export function mailCount(to: string): number {
  const dir = process.env.E2E_OUTBOX_DIR!
  return readdirSync(dir)
    .map((file) => JSON.parse(readFileSync(join(dir, file), 'utf8')) as Mail)
    .filter((mail) => mail.to === to).length
}

/** Registra a un miembro y abre el enlace de verificación del correo. Devuelve su correo. */
export async function registerVerified(
  client: APIRequestContext,
  email = freshEmail(),
  password = GOOD_PASSWORD,
): Promise<string> {
  expect((await signUp(client, email, password)).status()).toBe(200)
  const { url } = await mailFor(email, 'verification')
  expect(url.startsWith(`${ORIGIN}/api/auth/verify-email?token=`)).toBe(true)
  // Con callbackURL Better Auth redirige; sin él responde JSON. Las dos cosas verifican.
  const verified = await client.get(url, { maxRedirects: 0 })
  expect([200, 302]).toContain(verified.status())
  return email
}

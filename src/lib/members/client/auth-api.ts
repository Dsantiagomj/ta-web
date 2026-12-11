// Cliente mínimo de /api/auth/* (Better Auth) con `fetch` a pelo: sin la librería de cliente,
// que no cabe en el presupuesto de JavaScript de las pantallas. Nunca lanza: devuelve el
// resultado o el error ya traducido a texto para la pantalla.
import { authStrings } from './auth-strings'

export type AuthResult<T = unknown> =
  { ok: true; data: T } | { ok: false; status: number; code: string | undefined; message: string }

const BY_CODE: Record<string, string> = {
  INVALID_EMAIL_OR_PASSWORD: authStrings.invalidCredentials,
  EMAIL_NOT_VERIFIED: authStrings.emailNotVerified,
  PASSWORD_TOO_SHORT: authStrings.passwordTooShort,
  PASSWORD_TOO_LONG: authStrings.passwordTooLong,
  PASSWORD_COMPROMISED: authStrings.passwordPwned,
  USER_ALREADY_EXISTS: authStrings.userExists,
  USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL: authStrings.userExists,
  INVALID_EMAIL: authStrings.invalidEmail,
  INVALID_TOKEN: authStrings.invalidToken,
  INVALID_NAME: authStrings.invalidName,
  // Complemento del captcha de Better Auth.
  VERIFICATION_FAILED: authStrings.captchaFailed,
  MISSING_RESPONSE: authStrings.captchaFailed,
  UNKNOWN_ERROR: authStrings.captchaFailed,
  EXTERNAL_ERROR: authStrings.captchaFailed,
}

/** El texto para un error: por código si lo conocemos; si no, 429 es límite y lo demás, genérico. */
export function messageFor(code: string | undefined, status: number): string {
  const byCode = code ? BY_CODE[code] : undefined
  if (byCode) return byCode
  return status === 429 ? authStrings.rateLimited : authStrings.generic
}

async function call<T>(path: string, init: RequestInit): Promise<AuthResult<T>> {
  let response: Response
  try {
    response = await fetch(`/api/auth${path}`, { ...init, credentials: 'same-origin' })
  } catch {
    return { ok: false, status: 0, code: undefined, message: authStrings.generic }
  }
  const body = (await response.json().catch(() => null)) as (T & { code?: unknown }) | null
  if (response.ok) return { ok: true, data: body as T }
  const code = typeof body?.code === 'string' ? body.code : undefined
  return { ok: false, status: response.status, code, message: messageFor(code, response.status) }
}

/** POST con cuerpo JSON a `/api/auth{path}`, p. ej. `authPost('/sign-in/email', { email })`. */
export function authPost<T = unknown>(path: string, body: unknown): Promise<AuthResult<T>> {
  return call<T>(path, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  })
}

/** GET a `/api/auth{path}`. */
export function authGet<T = unknown>(path: string): Promise<AuthResult<T>> {
  return call<T>(path, { method: 'GET' })
}

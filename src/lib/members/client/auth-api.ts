// Cliente mínimo de /api/auth/* (Better Auth): sin la librería de cliente,
// que no cabe en el presupuesto de JavaScript de las pantallas. Nunca lanza: devuelve el
// resultado o el error ya traducido a texto para la pantalla.
import { apiFetch } from '@/lib/site/api-fetch'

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

async function call<T>(
  path: string,
  init: { method: string; json?: unknown },
): Promise<AuthResult<T>> {
  const { ok, status, data } = await apiFetch<T & { code?: unknown }>(`/api/auth${path}`, init)
  if (ok) return { ok, data: data as T }
  const code = typeof data?.code === 'string' ? data.code : undefined
  return { ok, status, code, message: messageFor(code, status) }
}

/** POST con cuerpo JSON a `/api/auth{path}`, p. ej. `authPost('/sign-in/email', { email })`. */
export function authPost<T = unknown>(path: string, body: unknown): Promise<AuthResult<T>> {
  return call<T>(path, { method: 'POST', json: body })
}

/** GET a `/api/auth{path}`. */
export function authGet<T = unknown>(path: string): Promise<AuthResult<T>> {
  return call<T>(path, { method: 'GET' })
}

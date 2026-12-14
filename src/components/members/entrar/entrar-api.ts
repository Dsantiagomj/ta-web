// Las llamadas de las pantallas de /entrar a /api/auth/* (Better Auth) con `fetch` a pelo.
// `authPost` de src/lib/members/client no deja poner cabeceras y las rutas con Turnstile
// piden `x-captcha-response`; esto añade esa cabecera y los códigos que solo conocen estas
// pantallas, y reutiliza su traducción de errores.
import { messageFor, type AuthResult } from '@/lib/members/client/auth-api'
import { safeNextPath } from '@/lib/members/client/next-path'
import { welcomeHref } from '@/lib/members/client/character'
import { authStrings } from '@/lib/members/client/auth-strings'

const SCREEN_CODES: Record<string, string> = {
  TERMS_NOT_ACCEPTED: authStrings.termsNotAccepted,
  SIGN_UP_CLOSED: authStrings.signUpClosed,
  DEVICE_SIGN_UP_LIMIT: authStrings.deviceLimit,
  MEMBER_BLOCKED: authStrings.memberBlocked,
}

export type Provider = 'google' | 'discord'
/** Con qué se entró la última vez: un proveedor o el correo y la clave. */
export type LastMethod = Provider | 'email'

/** POST con cuerpo JSON; `captcha` es el token de Turnstile, para las rutas que lo piden. */
export async function postAuth<T = unknown>(
  path: string,
  body: unknown,
  captcha?: string | null,
): Promise<AuthResult<T>> {
  let response: Response
  try {
    response = await fetch(`/api/auth${path}`, {
      method: 'POST',
      credentials: 'same-origin',
      headers: {
        'content-type': 'application/json',
        ...(captcha ? { 'x-captcha-response': captcha } : {}),
      },
      body: JSON.stringify(body),
    })
  } catch {
    return { ok: false, status: 0, code: undefined, message: authStrings.generic }
  }
  const json = (await response.json().catch(() => null)) as (T & { code?: unknown }) | null
  if (response.ok) return { ok: true, data: json as T }
  const code = typeof json?.code === 'string' ? json.code : undefined
  return {
    ok: false,
    status: response.status,
    code,
    message: (code && SCREEN_CODES[code]) || messageFor(code, response.status),
  }
}

/** Dónde vuelve el enlace del correo de verificación: a /entrar, que lo recibe con o sin sesión. */
export function verifiedCallback(next: string): string {
  return `/entrar?verificado=1&next=${encodeURIComponent(safeNextPath(next))}`
}

/**
 * Empieza la entrada con Google o Discord: Better Auth da la URL del proveedor y el navegador
 * va a ella. Devuelve el error ya traducido si no hay URL; si la hay, no vuelve (la página se va).
 */
export async function startSocial(provider: Provider, next: string): Promise<string | undefined> {
  const target = safeNextPath(next)
  const result = await postAuth<{ url?: string }>('/sign-in/social', {
    provider,
    callbackURL: target,
    // Una cuenta nueva pasa antes por la creación de su personaje (S3), que cuenta el alta.
    newUserCallbackURL: welcomeHref(target, provider),
    // Better Auth añade `?error=<código>`; la pantalla de entrar lo dice con sus palabras.
    errorCallbackURL: `/entrar?next=${encodeURIComponent(target)}`,
  })
  if (!result.ok) return result.message
  const url = result.data.url
  if (!url) return authStrings.generic
  window.location.assign(url)
  return undefined
}

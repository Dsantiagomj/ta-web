// Lo que las páginas de /entrar deciden en el servidor y pasan a sus islas como valores: qué
// proveedores hay, la clave pública de Turnstile y a dónde se vuelve. Solo lo importan páginas
// `force-dynamic`. Lee `env` entero (nunca `process.env.NEXT_PUBLIC_…` suelto, que Next fija
// al compilar): la clave de cada entorno es la de su proceso, no la del build.
import { CLOSED_BY_DEVICE_LIMIT, sessionTokenFromCookies } from '@/lib/members/closed-sessions'
import { safeNextPath } from '@/lib/members/client/next-path'
import { membersMode } from '@/lib/members/flags'
import { emailSignUpOpen } from '@/lib/members/sign-up-cap'
import { memberSocialProviders } from '@/lib/members/social'

import type { LastMethod, Provider } from './entrar-api'
import type { SignInNotice } from './SignInForm'

type Env = Record<string, string | undefined>
export type SearchValue = string | string[] | undefined

/** Los proveedores con su id y su secreto: nunca se dibuja un botón que no puede funcionar. */
export function configuredProviders(env: Env): Provider[] {
  const configured = Object.keys(memberSocialProviders(env))
  return (['google', 'discord'] as const).filter((provider) => configured.includes(provider))
}

/** La clave pública del widget de Turnstile, o undefined sin ella (desarrollo sin Turnstile). */
export function turnstileSiteKey(env: Env): string | undefined {
  return env.NEXT_PUBLIC_TURNSTILE_SITE_KEY?.trim() || undefined
}

/**
 * El valor de la cookie del último método (auth.ts, LAST_METHOD_COOKIE), si es uno que la
 * pantalla dibuja: el correo siempre; Google o Discord solo si su botón está.
 */
export function lastMethodOf(
  value: string | undefined,
  providers: readonly Provider[],
): LastMethod | null {
  if (value === 'email') return 'email'
  return providers.find((provider) => provider === value) ?? null
}

/**
 * Si /entrar/registro pinta el formulario de correo (sign-up-cap.ts). Si la base falla, sale
 * abierto: el servidor vuelve a mirar al registrarse y responde `SIGN_UP_CLOSED` si toca.
 */
export async function emailSignUpOpenNow(env: Env): Promise<boolean> {
  try {
    // Perezoso: las demás funciones de este módulo no cargan Payload ni Better Auth.
    const { memberDb } = await import('@/lib/members/viewer')
    return await emailSignUpOpen(await memberDb(), env)
  } catch (error) {
    console.error(
      `No se pudo leer el tope de registros (${error instanceof Error ? error.name : 'Error'})`,
    )
    return true
  }
}

/**
 * LOCK-4 (S21): si la cookie de sesión que este navegador aún guarda es de una sesión que cerró
 * el límite de dispositivos (closed-sessions.ts). Solo se llama sin sesión válida. Sin cookie no
 * se pregunta a la base; si la base falla, /entrar sale sin aviso.
 */
export async function closedByDeviceLimit(
  cookieHeader: string | null,
  deps: { reasonOf?: (token: string) => Promise<string | null> } = {},
): Promise<boolean> {
  const token = sessionTokenFromCookies(cookieHeader)
  if (!token) return false
  try {
    const reasonOf =
      deps.reasonOf ??
      (async (value: string) => {
        // Perezoso, como emailSignUpOpenNow: lo demás de este módulo no carga Payload.
        const [{ memberDb }, { closedSessionReason }] = await Promise.all([
          import('@/lib/members/viewer'),
          import('@/lib/members/closed-sessions'),
        ])
        return closedSessionReason(await memberDb(), value)
      })
    return (await reasonOf(token)) === CLOSED_BY_DEVICE_LIMIT
  } catch (error) {
    console.error(
      `No se pudo leer por qué se cerró la sesión (${error instanceof Error ? error.name : 'Error'})`,
    )
    return false
  }
}

export function isBeta(env: Env): boolean {
  return membersMode(env) === 'beta'
}

export const first = (value: SearchValue): string | undefined =>
  Array.isArray(value) ? value[0] : value

/** `?next=` validado: `hasNext` dice si el visitante trajo uno; sin él, /cuenta. */
export function parseNext(value: SearchValue): { next: string; hasNext: boolean; raw?: string } {
  const raw = first(value)
  const safe = safeNextPath(raw, '')
  return { next: safe || '/cuenta', hasNext: safe !== '', raw }
}

/**
 * Lo que la URL cuenta al llegar: qué pasó con un enlace o con un proveedor. Venir de una
 * página protegida (`?next=`) no pide aviso: lo dice la entradilla (destination.ts).
 */
export function noticeOf(verified: string | undefined, error: string | undefined): SignInNotice {
  if (error) {
    if (error === 'BETA_CLOSED') return 'beta'
    // Google o Discord desde un navegador que ya registró demasiadas cuentas (devices.ts).
    if (error === 'DEVICE_SIGN_UP_LIMIT') return 'device'
    // Una cuenta bloqueada desde el panel (blocks.ts): Google, Discord o el enlace del correo.
    if (error === 'MEMBER_BLOCKED') return 'blocked'
    // El correo del proveedor ya es de un miembro que entra de otra forma, y solo Google se
    // enlaza solo (social.ts, allowAccountCreate): Discord se vincula desde el perfil. Better
    // Auth solo llega a ese gancho con el correo verificado por el proveedor; sin verificar,
    // el código es otro y el aviso sigue siendo el genérico.
    if (error === 'unable_to_link_account') return 'linked'
    // El proveedor no mandó ningún correo: una cuenta de Discord creada solo con el teléfono.
    // No dice nada de si hay cuenta aquí: sin correo no hay a quién buscar.
    if (error === 'email_not_found') return 'noEmail'
    // Los de verificación caducada o usada; cualquier otro es de un proveedor (Google, Discord).
    return error === 'INVALID_TOKEN' || error === 'TOKEN_EXPIRED' ? 'link' : 'provider'
  }
  if (verified) return 'verified'
  return null
}

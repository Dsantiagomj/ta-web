// Lo que las páginas de /entrar deciden en el servidor y pasan a sus islas como valores: qué
// proveedores hay, la clave pública de Turnstile y a dónde se vuelve. Solo lo importan páginas
// `force-dynamic`. Lee `env` entero (nunca `process.env.NEXT_PUBLIC_…` suelto, que Next fija
// al compilar): la clave de cada entorno es la de su proceso, no la del build.
import { safeNextPath } from '@/lib/members/client/next-path'
import { membersMode } from '@/lib/members/flags'
import { memberSocialProviders } from '@/lib/members/social'

import type { LastMethod, Provider } from './entrar-api'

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

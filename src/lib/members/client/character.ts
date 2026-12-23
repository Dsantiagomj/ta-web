// Si el miembro ya creó su personaje (S3) y adónde va si no. Sin dependencias: lo usan el
// servidor (las guardas de /entrar y /cuenta/bienvenida) y las islas del cliente.
import { safeNextPath } from './next-path'

/** Un personaje está creado cuando tiene clase; el provisional sin clase no cuenta. */
export function hasCharacter(profiles: readonly { breedId: number | null }[]): boolean {
  return profiles.some((profile) => profile.breedId !== null)
}

/** Cuántos personajes puede tener una cuenta Premium (SA-10). El servidor lo aplica al crear. */
export const PREMIUM_PROFILE_LIMIT = 99

/** Con qué se dio de alta una cuenta que llega de Google o Discord (ANA-1). */
export type SignupMethod = 'google' | 'discord'

/**
 * /cuenta/bienvenida con el destino al que seguir después (validado). Con `alta`, la cuenta se
 * acaba de crear con ese proveedor y la bienvenida lo cuenta en Umami.
 */
export function welcomeHref(next: string | null | undefined, alta?: SignupMethod): string {
  const href = `/cuenta/bienvenida?next=${encodeURIComponent(safeNextPath(next))}`
  return alta ? `${href}&alta=${alta}` : href
}

/** El `?alta=` de la URL, solo si es un proveedor conocido; cualquier otra cosa es nada. */
export function signupMethod(raw: string | string[] | null | undefined): SignupMethod | null {
  const value = Array.isArray(raw) ? raw[0] : raw
  return value === 'google' || value === 'discord' ? value : null
}

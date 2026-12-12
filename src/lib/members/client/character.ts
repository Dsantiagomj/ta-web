// Si el miembro ya creó su personaje (S3) y adónde va si no. Sin dependencias: lo usan el
// servidor (las guardas de /entrar y /cuenta/bienvenida) y las islas del cliente.
import { safeNextPath } from './next-path'

/** Un personaje está creado cuando tiene clase; el provisional sin clase no cuenta. */
export function hasCharacter(profiles: readonly { breedId: number | null }[]): boolean {
  return profiles.some((profile) => profile.breedId !== null)
}

/** /cuenta/bienvenida con el destino al que seguir después (validado). */
export function welcomeHref(next: string | null | undefined): string {
  return `/cuenta/bienvenida?next=${encodeURIComponent(safeNextPath(next))}`
}

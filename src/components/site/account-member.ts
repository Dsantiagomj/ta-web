import type { Me, MeProfile } from '@/lib/site/me'

// El miembro del botón de cuenta, tal como lo manda /api/me. No importa nada de `src/lib/members`:
// solo conoce la forma de la respuesta.

type SignedIn = Extract<Me, { signedIn: true }>
/** El miembro, tal como lo manda /api/me: lo que este botón necesita, y el resto si viene. */
export type Member = Pick<SignedIn, 'signedIn' | 'name' | 'avatar' | 'plan' | 'profiles'> &
  Partial<SignedIn>

/** Si la cuenta es Premium. Copia mínima de la regla de `src/lib/members` (presupuesto de JS). */
export const isPremium = (member: Member) => member.plan === 'premium'

/** Si la respuesta de /api/me es la de un miembro con la forma que el botón sabe pintar. */
export function isMember(value: unknown): value is Member {
  if (typeof value !== 'object' || value === null) return false
  const data = value as Record<string, unknown>
  return data.signedIn === true && typeof data.name === 'string'
}

/** El personaje principal ya creado (con clase); sin él, `null`. */
export function mainCharacter(member: Member): MeProfile | null {
  if (!Array.isArray(member.profiles)) return null
  const characters = member.profiles.filter(
    (p): p is MeProfile & { breedId: number } =>
      typeof p?.name === 'string' && typeof p.breedId === 'number',
  )
  return characters.find((p) => p.isDefault) ?? characters[0] ?? null
}

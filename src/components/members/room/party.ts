import { RECENT_KEPT } from '@/lib/checklists/progress/character-list'

// Quién sale de pie en la sala de /cuenta (DESIGN.md, `/cuenta`). Sin React ni navegador.

/** Los que caben en un grupo de Dofus. */
export const PARTY_MAX = RECENT_KEPT

/**
 * Con quien juegas, el principal (el primero de la cuenta), los últimos usados en este navegador y,
 * si sobra sitio, los demás en su orden. `rest` son los que no caben. Sin activo conocido manda el
 * principal, que es con el que se entra.
 */
export function partyOf<T extends { id: string }>(
  characters: readonly T[],
  activeId: string | null,
  recent: readonly string[],
): { shown: T[]; rest: number } {
  const byId = new Map(characters.map((one) => [one.id, one]))
  const order = [activeId, characters[0]?.id, ...recent, ...byId.keys()]
  const shown = [...new Set(order)].flatMap((id) => (id && byId.get(id)) || []).slice(0, PARTY_MAX)
  return { shown, rest: characters.length - shown.length }
}

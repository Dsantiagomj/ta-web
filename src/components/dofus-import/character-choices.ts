// A quién se le puede importar: los que se usan, y el resto con el buscador. Sin React ni navegador.
import { matchesCharacter } from '@/components/members/personaje/character-search'
import type { Character } from '@/components/members/personaje/CharacterForm'
import { PARTY_MAX, partyOf } from '@/components/members/room/party'

/**
 * Los que salen en «¿A qué personaje?»: el elegido siempre, y con él los últimos usados, hasta los
 * que caben en un grupo. Buscando, los que casan. `total`: de cuántos salen.
 */
export function choicesFor(
  characters: readonly Character[],
  {
    picked,
    activeId,
    recent,
    query,
  }: { picked: string; activeId: string | null; recent: readonly string[]; query: string },
): { shown: Character[]; total: number } {
  if (query.trim() !== '') {
    const found = characters.filter((one) => matchesCharacter(one, query))
    return { shown: found.slice(0, PARTY_MAX), total: found.length }
  }
  const { shown } = partyOf(characters, activeId, recent)
  const chosen = characters.find(({ id }) => id === picked)
  return {
    // Uno que se buscó entra en el sitio del último: los demás no se mueven.
    shown: chosen && !shown.includes(chosen) ? [...shown.slice(0, PARTY_MAX - 1), chosen] : shown,
    total: characters.length,
  }
}

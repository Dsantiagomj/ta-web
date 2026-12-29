// Con quién se juega en la guía de una misión (DESIGN.md, Who you play with): con el personaje
// activo o, en un servidor multicuenta, con todos los que tiene ahí. El activo es el de toda la web
// (character.ts); el equipo se apunta en este navegador como el último con el que se jugó
// (`noteRecent`, character-list.ts), y elegir después a otro personaje, donde sea, lo quita de ahí.
import type { StorageLike } from '@/lib/browser-storage/storage'
import { isMultiAccount } from '@/lib/members/servers'

import { activeCharacter, type Character, type Characters } from './character'
import { readRecent } from './character-list'

/** Cómo se apunta el equipo de un servidor entre los ids de los personajes. */
export const teamKey = (server: string): string => `*${server}`

/** Los personajes que van juntos: los del mismo servidor, en el orden de la cuenta. */
export const onServer = (list: Character[], server: string | null): Character[] =>
  list.filter((c) => c.server === server)

/** Si en ese servidor se puede jugar con todos: multicuenta y con dos o más. */
export const playsAsTeam = (list: Character[], server: string | null): boolean =>
  isMultiAccount(server) && onServer(list, server).length > 1

/** El servidor del equipo con el que se juega, o `null` si se juega solo con el activo. */
export function pickedTeam(
  storage: Pick<StorageLike, 'getItem'>,
  characters: Characters,
): string | null {
  const server = activeCharacter(characters)?.server ?? null
  if (!server || readRecent(storage)[0] !== teamKey(server)) return null
  return playsAsTeam(characters.list, server) ? server : null
}

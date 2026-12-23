// Con qué personaje se escribe y lo que falta por saber de él: el nivel y, en los antiguos, el
// servidor. Sin React (tests/unit/board-who.test.ts).
import { call } from '@/components/game/comments/call'
import { parseLevel } from '@/lib/board/limits'
import { isServer } from '@/lib/members/servers'

import { boardStrings as s } from './strings'
import type { BoardCharacter, Learned } from './types'

/** Lo que se eligió en el formulario; sin tocar, vale lo que ya se sabe del personaje. */
export type Who = { profileId?: string; level?: string; server?: string }

/** El elegido; si no, el principal. */
export const chosenOf = (characters: BoardCharacter[], who: Who): BoardCharacter | undefined =>
  characters.find(({ id }) => id === who.profileId) ??
  characters.find(({ isDefault }) => isDefault) ??
  characters[0]

export const levelOf = (character: BoardCharacter, who: Who): string =>
  who.level ?? String(character.level ?? '')

/** Un personaje antiguo que no dijo su servidor, o que dijo uno que ya cerró. */
export const lacksServer = ({ server, readOnly }: BoardCharacter): boolean =>
  !readOnly && !isServer(server)

export type WhoError = { field?: 'level' | 'server'; text: string }

/**
 * Comprueba el nivel y guarda el servidor si le faltaba: publicar lo exige, y el servidor es del
 * personaje, no del anuncio. Devuelve lo que ya se sabe de él, o qué falta.
 */
export async function settleWho(
  character: BoardCharacter,
  who: Who,
): Promise<(Learned & { level: number }) | { error: WhoError }> {
  const level = parseLevel(Number(levelOf(character, who).trim()))
  if (!level) return { error: { field: 'level', text: s.who.errors.level } }
  if (!lacksServer(character)) return { level }
  const { server } = who
  if (!isServer(server)) return { error: { field: 'server', text: s.who.errors.server } }
  const { status } = await call(`/api/personajes/${character.id}`, {
    method: 'PATCH',
    body: { server },
  })
  if (status === 200) return { level, server }
  return { error: { text: status === 401 ? s.errors.signedOut : s.who.errors.saveServer } }
}

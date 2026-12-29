import { breedById } from '@/lib/members/breeds'
import { fold } from '@/lib/text/fold'

import type { Character } from './CharacterForm'

/** Si tiene todas las palabras en su nombre, su clase o su servidor. */
export function matchesCharacter({ name, breedId, server }: Character, query: string): boolean {
  const text = fold(`${name} ${breedById(breedId)?.name ?? ''} ${server ?? ''}`)
  return fold(query)
    .split(/\s+/)
    .every((word) => text.includes(word))
}

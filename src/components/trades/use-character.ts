import { useSyncExternalStore } from 'react'

import { CHARACTER_KEY } from '@/lib/browser-storage/keys'
import { readText, safeStorage } from '@/lib/browser-storage/storage'
import {
  activeCharacter,
  onCharacterChange,
  readCharacters,
  type Characters,
} from '@/lib/checklists/progress/character'

let text: string | null | undefined
let read: Characters | null = null

/** Los apuntados en este navegador, el mismo objeto mientras no cambien. */
function charactersNow(): Characters | null {
  const now = readText(safeStorage, CHARACTER_KEY) ?? null
  if (now !== text) {
    text = now
    read = readCharacters(safeStorage)
  }
  return read
}

const nothing = () => undefined

/**
 * Los personajes y el activo, el que cambia almas. `undefined` mientras no se sabe (en el servidor);
 * `null`, sin apuntar todavía: los escribe la sincronización al arrancar.
 */
export const useCharacters = (): Characters | null | undefined =>
  useSyncExternalStore(onCharacterChange, charactersNow, nothing)

export { activeCharacter }

// Cómo se ordena la lista de personajes (DESIGN.md, Character switcher). La pintan el menú de la
// cuenta (`CharacterPicker`) y «Progreso de» en las checklists y el planificador
// (`character-chip.ts`), y las dos tienen que decir lo mismo. Premium no tiene tope de personajes
// (S23): desde el quinto la lista lleva buscador y sube los últimos usados.
import { RECENT_CHARACTERS_KEY } from '@/lib/browser-storage/keys'
import {
  jsonText,
  readKey,
  writeKey,
  type StorageLike,
  type StoredKey,
} from '@/lib/browser-storage/storage'
import { fold } from '@/lib/text/fold'

import type { Character, Characters } from './character'

/** Los ids de los últimos personajes usados en este navegador; cerrar sesión los borra. */
export { RECENT_CHARACTERS_KEY }
const recentKey: StoredKey<string[]> = {
  name: RECENT_CHARACTERS_KEY,
  parse: jsonText((raw) =>
    Array.isArray(raw) ? raw.filter((id): id is string => typeof id === 'string') : [],
  ),
  text: JSON.stringify,
}

/** Con cuántos personajes la lista lleva buscador y grupos. */
const SEARCH_FROM = 5
/** Cuántos caben en «Recientes», contando el activo. */
const RECENT_MAX = 3
/**
 * Cuántos se guardan, los de un grupo de Dofus: los que enseñan la guía en «Últimos con los que
 * jugaste» (play-select.ts) y la sala de /cuenta (room/party.ts).
 */
export const RECENT_KEPT = 8
/** Con cuántos personajes, repartidos en varios servidores, cada servidor se pliega en una fila. */
const FOLD_FROM = 17

export interface CharacterGroup {
  /** «Recientes» o «Los demás»; `null` si la lista va sin grupos. */
  title: 'recent' | 'rest' | null
  list: Character[]
}

/** Si la lista es larga: con buscador, y con tope de altura. */
export const hasSearch = (characters: Characters): boolean => characters.list.length >= SEARCH_FROM

/** Si son tantos que cada servidor va plegado: aquí y en la guía de una misión. */
export const foldsByServer = ({ list }: Characters): boolean =>
  list.length >= FOLD_FROM && new Set(list.map((c) => c.server)).size > 1

/** Sin almacenamiento, o con algo roto, la lista sale sin «Recientes». */
export const readRecent = (storage: Pick<StorageLike, 'getItem'> | null): string[] =>
  readKey(storage, recentKey)

/**
 * Apunta un cambio de personaje: el nuevo y el que se deja quedan los primeros. La guía apunta
 * también el equipo con el que se juega, `*Tal Kasha` (team-pick.ts), que esta lista no enseña.
 */
export function noteRecent(
  storage: Pick<StorageLike, 'getItem' | 'setItem'>,
  id: string,
  left: string,
): void {
  const ids = [...new Set([id, left, ...readRecent(storage)])].slice(0, RECENT_KEPT)
  // Sin espacio o sin permiso solo se pierde el orden de la lista: el cambio sigue adelante.
  writeKey(storage, recentKey, ids)
}

/** «Kiwi 2» va antes que «Kiwi 10». */
const byName = (a: Character, b: Character) => a.name.localeCompare(b.name, 'es', { numeric: true })

/** Lo que mira el buscador: el nombre, la clase (por el archivo de su cabeza) y el servidor. */
const words = (c: Character) =>
  fold(`${c.name} ${c.head?.match(/(\w+)-\w+\.webp$/)?.[1] ?? ''} ${c.server ?? ''}`)

/**
 * La lista tal como se pinta. Hasta cuatro, en el orden de la cuenta. Desde el quinto, el activo
 * y los últimos usados arriba y los demás por nombre; con algo escrito, solo los que tienen todas
 * las palabras en su nombre, su clase o su servidor (sin ninguno, vacía).
 */
export function characterGroups(
  { active, list }: Characters,
  recent: string[],
  query = '',
): CharacterGroup[] {
  if (list.length < SEARCH_FROM) return [{ title: null, list }]
  const text = fold(query.trim())
  if (text) {
    const found = list.filter((c) => text.split(/\s+/).every((word) => words(c).includes(word)))
    return found.length > 0 ? [{ title: null, list: found.sort(byName) }] : []
  }
  const top = [...new Set([active, ...recent])]
    .map((id) => list.find((c) => c.id === id))
    .filter((c): c is Character => c !== undefined)
    .slice(0, RECENT_MAX)
  const rest = list.filter((c) => !top.includes(c)).sort(byName)
  if (top.length < 2) return [{ title: null, list: [...top, ...rest] }]
  return [
    { title: 'recent', list: top },
    { title: 'rest', list: rest },
  ]
}

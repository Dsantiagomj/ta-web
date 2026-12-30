// Los personajes de la cuenta tal como los ven las islas del progreso (PREM-1). Con sesión, el
// arranque de la sincronización (`src/lib/progress-sync/start.ts`) los apunta aquí desde
// /api/me, y cambiar de personaje (`switch.ts`) cambia `active`. Las islas de las checklists
// solo leen esta clave: así saben de quién es el progreso que pintan y si se puede marcar, sin
// cargar nada de la cuenta. Sin sesión no existe, y cerrar sesión la borra.
import { CHARACTER_EVENT, CHARACTER_KEY } from '@/lib/browser-storage/keys'
import {
  jsonText,
  readKey,
  readText,
  removeKey,
  writeText,
  type StorageLike,
  type StoredKey,
} from '@/lib/browser-storage/storage'

export { CHARACTER_KEY }

export interface Character {
  id: string
  name: string
  server: string | null
  /** La cabeza de su clase; sin clase, `null`. */
  head: string | null
  /** Sin Premium, solo el primero que se creó guarda progreso (S23). */
  readOnly: boolean
}

export interface Characters {
  v: 1
  /** El personaje cuyo progreso tiene este navegador. */
  active: string
  list: Character[]
  /** La cuenta lleva una imagen subida: la cabecera no pinta la cara del activo mientras espera. */
  photo?: true
}

const text = (value: unknown) => (typeof value === 'string' ? value : null)

function character(value: unknown): Character | null {
  if (typeof value !== 'object' || value === null) return null
  const raw = value as Record<string, unknown>
  if (typeof raw.id !== 'string' || typeof raw.name !== 'string') return null
  return {
    id: raw.id,
    name: raw.name,
    server: text(raw.server),
    head: text(raw.head),
    readOnly: raw.readOnly === true,
  }
}

/** Los personajes de /api/me (`profiles`), en su orden; lo que no tenga forma se descarta. */
export function charactersOf(profiles: unknown): Character[] {
  if (!Array.isArray(profiles)) return []
  return profiles.map(character).filter((c): c is Character => c !== null)
}

const charactersKey: StoredKey<Characters | null> = {
  name: CHARACTER_KEY,
  parse: jsonText((raw) => {
    if (typeof raw !== 'object' || raw === null) return null
    const { active, list, photo } = raw as Record<string, unknown>
    const characters = charactersOf(list)
    if (typeof active !== 'string' || !characters.some((c) => c.id === active)) return null
    return { v: 1, active, list: characters, ...(photo === true && { photo }) }
  }),
  text: JSON.stringify,
}

export const readCharacters = (storage: Pick<StorageLike, 'getItem'>): Characters | null =>
  readKey(storage, charactersKey)

/** Apunta los personajes; `null` los quita (una cuenta sin personajes). */
export function writeCharacters(storage: StorageLike, value: Characters | null): void {
  const next = value ? charactersKey.text(value) : null
  const before = readText(storage, CHARACTER_KEY)
  // Sin almacenamiento las islas no ven el selector; el progreso sigue como siempre.
  if (before === undefined || before === next) return
  const saved = next
    ? writeText(storage, CHARACTER_KEY, next) === 'ok'
    : removeKey(storage, CHARACTER_KEY)
  if (!saved) return
  if (typeof window !== 'undefined') window.dispatchEvent(new Event(CHARACTER_EVENT))
}

/**
 * Avisa cuando los personajes o el activo pudieron cambiar, venga de donde venga: esta pestaña, otra
 * o una página que vuelve de la caché de atrás (`onProgressChange` hace lo mismo con el progreso).
 * Devuelve cómo dejar de escuchar.
 */
export function onCharacterChange(listener: () => void): () => void {
  const onStorage = (event: StorageEvent) => {
    if (event.key === CHARACTER_KEY || event.key === null) listener()
  }
  const onPageShow = (event: PageTransitionEvent) => {
    if (event.persisted) listener()
  }
  window.addEventListener(CHARACTER_EVENT, listener)
  window.addEventListener('storage', onStorage)
  window.addEventListener('pageshow', onPageShow)
  return () => {
    window.removeEventListener(CHARACTER_EVENT, listener)
    window.removeEventListener('storage', onStorage)
    window.removeEventListener('pageshow', onPageShow)
  }
}

/** El personaje activo, si la clave lo tiene. */
export function activeCharacter(value: Characters | null): Character | undefined {
  return value ? value.list.find((c) => c.id === value.active) : undefined
}

/** Si el personaje activo de este navegador es de solo ver (sin Premium, S23). */
export const activeReadOnly = (storage: Pick<StorageLike, 'getItem'>): boolean =>
  activeCharacter(readCharacters(storage))?.readOnly === true

/**
 * El evento con el que una isla del progreso pide cambiar de personaje (PREM-1): `detail.id`.
 * Lo atiende el menú de la cuenta (`AccountButton`), que es quien sincroniza, con
 * `preventDefault()`; si nadie lo atiende (la sesión caducó), `dispatchEvent` devuelve `true`.
 */
export const PICK_CHARACTER_EVENT = 'ta:personaje'

/** Lo que lleva ese evento: a quién cambiar y, si hace falta, a quién avisar cuando acabe, salga o no. */
export interface PickCharacter {
  id: string
  done?: () => void
}

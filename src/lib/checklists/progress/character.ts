// Los personajes de la cuenta tal como los ven las islas del progreso (PREM-1). Con sesión, el
// arranque de la sincronización (`src/lib/progress-sync/start.ts`) los apunta aquí desde
// /api/me, y cambiar de personaje (`switch.ts`) cambia `active`. Las islas de las checklists
// solo leen esta clave: así saben de quién es el progreso que pintan y si se puede marcar, sin
// cargar nada de la cuenta. Sin sesión no existe, y cerrar sesión la borra.
export const CHARACTER_KEY = 'ta-web:character'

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
}

interface Storage {
  getItem(key: string): string | null
  setItem(key: string, value: string): void
  removeItem(key: string): void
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

export function readCharacters(storage: Pick<Storage, 'getItem'>): Characters | null {
  try {
    const raw: unknown = JSON.parse(storage.getItem(CHARACTER_KEY) ?? 'null')
    if (typeof raw !== 'object' || raw === null) return null
    const { active, list } = raw as Record<string, unknown>
    const characters = charactersOf(list)
    if (typeof active !== 'string' || !characters.some((c) => c.id === active)) return null
    return { v: 1, active, list: characters }
  } catch {
    return null
  }
}

/** Apunta los personajes; `null` los quita (una cuenta sin personajes). */
export function writeCharacters(storage: Storage, value: Characters | null): void {
  const next = value ? JSON.stringify(value) : null
  try {
    if (storage.getItem(CHARACTER_KEY) === next) return
    if (next) storage.setItem(CHARACTER_KEY, next)
    else storage.removeItem(CHARACTER_KEY)
  } catch {
    // Sin localStorage las islas no ven el selector; el progreso sigue como siempre.
    return
  }
  // El navegador solo avisa con `storage` a las demás pestañas: las islas de esta (la cabecera
  // de la checklist, el menú de la cuenta) se enteran con el mismo evento.
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new StorageEvent('storage', { key: CHARACTER_KEY }))
  }
}

/** El personaje activo, si la clave lo tiene. */
export function activeCharacter(value: Characters | null): Character | undefined {
  return value ? value.list.find((c) => c.id === value.active) : undefined
}

/** Si el personaje activo de este navegador es de solo ver (sin Premium, S23). */
export const activeReadOnly = (storage: Pick<Storage, 'getItem'>): boolean =>
  activeCharacter(readCharacters(storage))?.readOnly === true

/**
 * El evento con el que una isla del progreso pide cambiar de personaje (PREM-1): `detail.id`.
 * Lo atiende el menú de la cuenta (`AccountButton`), que es quien sincroniza, con
 * `preventDefault()`; si nadie lo atiende (la sesión caducó), `dispatchEvent` devuelve `true`.
 */
export const PICK_CHARACTER_EVENT = 'ta:personaje'

// El progreso guardado en el navegador: uno solo para todas las checklists, en
// `ta-web:progress` (AGENTS.md, Members and progress). Las misiones van por su ID de DofusDB,
// los pasos por su stepId, los prerrequisitos por «<ID de la checklist>:<clave>» y los objetos
// por su ID de DofusDB (o «x:<texto>» si no son un objeto), con «#<stepId>» si solo cuentan para
// un paso. Cada entrada lleva cuándo cambió (`at`), para mezclarla algún día con la del servidor.
// Lo que se desmarca no deja un hueco: queda apuntado en `gone` con su hora, para que mezclar con
// una copia más antigua, donde seguía marcado, no lo vuelva a marcar (./merge.ts).
//
// Sin almacenamiento (modo privado, cuota llena, bloqueado) la checklist sigue funcionando, solo que
// no guarda (browser-storage/storage.ts).
import { PROGRESS_EVENT, PROGRESS_KEY } from '@/lib/browser-storage/keys'
import { readKey, readText, writeText, type StoredKey } from '@/lib/browser-storage/storage'

export { PROGRESS_KEY }

/**
 * Una clave de lo conseguido en sus partes: el objeto y, tras el último «#», el paso. El objeto
 * puede llevar «#» en su apartado («17994@orden #2»).
 */
export function ownedParts(key: string): [string, string | undefined] {
  const at = key.lastIndexOf('#')
  return at < 0 ? [key, undefined] : [key.slice(0, at), key.slice(at + 1)]
}

/** La parte de lo conseguido de los objetos de los prerrequisitos: «<clave>#pre». */
export const PREREQUISITE_PART = 'pre'

/** El contador más alto de una alma. */
export const SOUL_COUNT_MAX = 999

/** Si es un contador que se guarda: entero de 2 a `SOUL_COUNT_MAX` (con 1 no hay entrada). */
export const isSoulCount = (value: unknown): value is number =>
  typeof value === 'number' && Number.isInteger(value) && value >= 2 && value <= SOUL_COUNT_MAX

export interface QuestEntry {
  /** El objetivo por el que va o «done» si está terminada. */
  o: number | 'done'
  /** Quién la terminó: la checklist (su ID, o su id antiguo si no está aquí) y el paso. */
  by?: { c: number | string; s?: string }
  at: number
}

export interface Progress {
  v: 1
  quests: Record<string, QuestEntry>
  /**
   * Los pasos por su stepId. `auto`: lo marcó markFinishedSteps (sus misiones se terminaron en
   * otra checklist); vuelve a pendiente si dejan de estar terminadas.
   */
  steps: Record<string, { done: boolean; at: number; auto?: true }>
  prereqs: Record<string, number>
  owned: Record<string, number>
  /** Las almas que se tienen (el Ocre), por el ID de DofusDB de su monstruo. */
  souls: Record<string, number>
  /**
   * Cuántas se tienen de cada alma (el contador de Premium): solo las que son 2 o más, enteras y
   * hasta `SOUL_COUNT_MAX`, y solo de almas que están en `souls`. Sin entrada, una alma marcada
   * es una y una sin marcar es cero. Lo guardado antes no lo lleva y se lee igual.
   */
  soulCounts?: Record<string, number>
  /** Las checklists antiguas ya migradas, por su id («nebuloso»). */
  migrated: Record<string, number>
  /**
   * Lo que se desmarcó, por tipo y clave, con cuándo: la marca de borrado. Solo está si se
   * desmarcó algo; lo guardado antes de esto no la lleva y se lee igual. Lo que se lee del
   * progreso no la mira: una clave con marca es una clave sin marcar.
   */
  gone?: Gone
}

/** Los tipos de entrada que se pueden desmarcar. Los pasos desmarcados a mano ya son `done: false`. */
export const GONE_KINDS = ['quests', 'steps', 'prereqs', 'owned', 'souls'] as const
export type GoneKind = (typeof GONE_KINDS)[number]
export type Gone = Record<GoneKind, Record<string, number>>

// Las claves llegan de lo guardado y pueden llamarse «__proto__» o «toString»: se lee solo lo
// propio y se escribe como propiedad propia (con `[]=`, «__proto__» cambiaría el prototipo).
export const ownEntry = <T>(map: Record<string, T> | undefined, key: string): T | undefined =>
  map && Object.hasOwn(map, key) ? map[key] : undefined
export const putEntry = <T>(map: Record<string, T>, key: string, value: T) =>
  Object.defineProperty(map, key, { value, enumerable: true, writable: true, configurable: true })

export const emptyGone = (): Gone => ({ quests: {}, steps: {}, prereqs: {}, owned: {}, souls: {} })

/**
 * Apunta en `p.gone` que `keys` se desmarcaron en `at`. Cambia `p`, que ha de ser un progreso
 * nuevo (una copia, no el que se recibió): su `gone` se sustituye, nunca se toca el anterior.
 */
export function forget(p: Progress, kind: GoneKind, keys: string[], at: number): void {
  if (!keys.length) return
  const gone = p.gone ?? emptyGone()
  p.gone = { ...gone, [kind]: { ...gone[kind], ...Object.fromEntries(keys.map((k) => [k, at])) } }
}

export interface ProgressStorage {
  getItem(key: string): string | null
  setItem(key: string, value: string): void
}

export const emptyProgress = (): Progress => ({
  v: 1,
  quests: {},
  steps: {},
  prereqs: {},
  owned: {},
  souls: {},
  migrated: {},
})

const isObject = (value: unknown): value is Record<string, unknown> =>
  Boolean(value) && typeof value === 'object' && !Array.isArray(value)
const isTime = (value: unknown): value is number =>
  typeof value === 'number' && Number.isFinite(value)

function entries<T>(value: unknown, keep: (entry: unknown) => entry is T): Record<string, T> {
  if (!isObject(value)) return {}
  return Object.fromEntries(Object.entries(value).filter(([, entry]) => keep(entry))) as Record<
    string,
    T
  >
}

function isQuest(entry: unknown): entry is QuestEntry {
  if (!isObject(entry) || !isTime(entry.at)) return false
  if (entry.o !== 'done' && !(typeof entry.o === 'number' && entry.o >= 0)) return false
  if (entry.by === undefined) return true
  const by = entry.by
  return (
    isObject(by) &&
    (typeof by.c === 'number' || typeof by.c === 'string') &&
    (by.s === undefined || typeof by.s === 'string')
  )
}

const isStep = (entry: unknown): entry is Progress['steps'][string] =>
  isObject(entry) && typeof entry.done === 'boolean' && isTime(entry.at)

/** Las marcas de borrado de lo guardado, o nada si no hay ninguna. */
function parseGone(value: unknown): Gone | undefined {
  if (!isObject(value)) return undefined
  const gone = Object.fromEntries(GONE_KINDS.map((k) => [k, entries(value[k], isTime)])) as Gone
  return GONE_KINDS.some((k) => Object.keys(gone[k]).length > 0) ? gone : undefined
}

/** El progreso de un texto guardado; lo que no se entiende se descarta. */
export function parseProgress(text: string | null): Progress {
  let raw: unknown
  try {
    raw = JSON.parse(text ?? 'null')
  } catch {
    return emptyProgress()
  }
  if (!isObject(raw) || raw.v !== 1) return emptyProgress()
  const gone = parseGone(raw.gone)
  const souls = entries(raw.souls, isTime)
  const soulCounts = Object.fromEntries(
    Object.entries(entries(raw.soulCounts, isSoulCount)).filter(([id]) => Object.hasOwn(souls, id)),
  )
  return {
    v: 1,
    quests: entries(raw.quests, isQuest),
    steps: entries(raw.steps, isStep),
    prereqs: entries(raw.prereqs, isTime),
    owned: entries(raw.owned, isTime),
    souls,
    ...(Object.keys(soulCounts).length > 0 && { soulCounts }),
    migrated: entries(raw.migrated, isTime),
    ...(gone && { gone }),
  }
}

const BACKUP_APP = 'ta-web'
const BACKUP_KIND = 'checklist-progress'

/** El archivo de una copia de seguridad (`backupFile`). */
export const backupFile = (progress: Progress, at: Date) => ({
  app: BACKUP_APP,
  kind: BACKUP_KIND,
  v: 1,
  at: at.toISOString(),
  progress,
})

/**
 * El progreso de una copia de seguridad, o null si no es una copia válida: otra app, otra
 * versión, sin progreso o con alguna entrada que no se entiende. Una copia a medias no se
 * restaura nunca: borraría lo que hay.
 */
export function parseBackup(text: string): Progress | null {
  let raw: unknown
  try {
    raw = JSON.parse(text)
  } catch {
    return null
  }
  if (!isObject(raw) || raw.app !== BACKUP_APP || raw.kind !== BACKUP_KIND || raw.v !== 1) {
    return null
  }
  const progress = raw.progress
  if (!isObject(progress) || progress.v !== 1) return null
  const parsed = parseProgress(JSON.stringify(progress))
  const maps = ['quests', 'steps', 'prereqs', 'owned', 'migrated'] as const
  const intact =
    maps.every(
      (name) =>
        isObject(progress[name]) &&
        Object.keys(progress[name] as object).length === Object.keys(parsed[name]).length,
    ) &&
    // Las almas llegaron después: una copia de antes no las lleva y vale igual.
    (progress.souls === undefined ||
      (isObject(progress.souls) &&
        Object.keys(progress.souls).length === Object.keys(parsed.souls).length)) &&
    // Los contadores, igual: sin ellos vale; con alguno que no se entiende, la copia no vale.
    (progress.soulCounts === undefined ||
      (isObject(progress.soulCounts) &&
        Object.keys(progress.soulCounts).length === Object.keys(parsed.soulCounts ?? {}).length))
  return intact ? parsed : null
}

/** El progreso tal como se guarda, en `ta-web:progress` y en lo apartado al entrar (guest.ts). */
export const progressFormat = { parse: parseProgress, text: JSON.stringify } satisfies Omit<
  StoredKey<Progress>,
  'name'
>
const progressKey: StoredKey<Progress> = { name: PROGRESS_KEY, ...progressFormat }

export const readProgress = (storage: Pick<ProgressStorage, 'getItem'>): Progress =>
  readKey(storage, progressKey)

type ProgressWriteListener = (
  before: string | null,
  after: string,
  storage: ProgressStorage,
  saved: boolean,
) => void

const writeListeners = new Set<ProgressWriteListener>()

/**
 * Avisa de cada guardado del progreso, con lo de antes, lo de después y dónde se guardó (la
 * sincronización con la cuenta, PROG-5, saca de ahí lo que cambió). Todo guardado pasa por `writeProgress`, así que
 * nadie más tiene que avisar. Con `saved` en `false` no cupo en el navegador, pero la página lo enseña
 * hecho (`tellUnsaved`). Devuelve cómo dejar de escuchar.
 */
export function onProgressWrite(listener: ProgressWriteListener): () => void {
  writeListeners.add(listener)
  return () => void writeListeners.delete(listener)
}

function tell(...write: Parameters<ProgressWriteListener>): void {
  for (const listener of [...writeListeners]) {
    try {
      listener(...write)
    } catch (error) {
      console.error(error)
    }
  }
}

/** Lo que la página enseña y no cupo en el navegador: la cuenta aún puede recibirlo. Solo para follow.ts. */
export const tellUnsaved = (storage: ProgressStorage, before: string | null, shown: Progress) =>
  tell(before, progressKey.text(shown), storage, false)

/**
 * Lo que un texto guardado dice de quién lo escribió. No es parte del progreso: no va en copias de
 * seguridad, en lo apartado ni a la cuenta. Con ello una pestaña sabe si otra guardó sin haber
 * visto su marca (./clash.ts). Lo guardado antes de esto no lo lleva.
 */
export interface Trail {
  /** De cada pestaña cuyo guardado está dentro, el número del último. */
  w?: Record<string, number>
  /** Cambia cuando el progreso pasa a ser otro (otro personaje, lo apartado al entrar). */
  b?: string
}
/** Las pestañas que se apuntan: las últimas en escribir. */
const TRAIL_TABS = 6

export function trailOf(text: string | null): Trail {
  try {
    const raw: unknown = JSON.parse(text ?? 'null')
    if (isObject(raw) && isObject(raw.w)) return raw as Trail
  } catch {
    // Roto: como si no hubiera nada.
  }
  return {}
}

const newId = () => `t${Math.random().toString(36).slice(2, 7)}`
let tab: string | undefined
let writes = 0
/** El nombre de esta pestaña en `Trail.w`: uno por carga de página. */
export const tabName = () => (tab ??= newId())

/** El texto que se guarda encima de `before`: el progreso y quién lo ha escrito. */
function trailed(progress: Progress, before: string | null, other: boolean): string {
  const { w = {}, b } = trailOf(before)
  const name = tabName()
  const rest = Object.entries(w).filter(([id]) => id !== name)
  const book = other ? newId() : b
  return JSON.stringify({
    ...progress,
    ...(book && { b: book }),
    w: { ...Object.fromEntries(rest.slice(1 - TRAIL_TABS)), [name]: ++writes },
  } satisfies Progress & Trail)
}

let together = 0
let due = false

/** Avisa a quien sigue el progreso en esta pestaña; dentro de `commitProgress`, al terminar. */
function announce(): void {
  if (together > 0) due = true
  else if (typeof window !== 'undefined') window.dispatchEvent(new Event(PROGRESS_EVENT))
}

/**
 * Escrituras que van juntas (cambiar de personaje: el progreso, su estado, la cola y la lista):
 * quien sigue el progreso se entera una vez, con todo ya escrito.
 */
export function commitProgress<T>(write: () => T): T {
  together += 1
  try {
    return write()
  } finally {
    together -= 1
    if (together === 0 && due) {
      due = false
      announce()
    }
  }
}

/**
 * Cambia el progreso guardado. Lo lee en ese momento, así que nadie devuelve al navegador una copia
 * vieja; si `change` devuelve lo mismo no escribe nada. `false` si el navegador no deja leer o
 * guardar: «no se pudo leer» no es «no hay nada», y escribir encima borraría lo guardado.
 * Las islas, que además lo enseñan, escriben por su vista (follow.ts). `other`: lo que se guarda no
 * parte de lo que hay, es otro progreso (otro personaje, apartarlo al entrar).
 */
export function updateProgress(
  storage: ProgressStorage,
  change: (current: Progress) => Progress,
  { other = false }: { other?: boolean } = {},
): boolean {
  const text = readText(storage, PROGRESS_KEY)
  if (text === undefined) return false
  const current = progressKey.parse(text)
  const next = change(current)
  return next === current || saveProgress(storage, next, other) !== null
}

/**
 * Guarda el progreso y avisa; false si el navegador no deja guardarlo, o leer lo que ya hay. Solo
 * para el almacén: escribe quien parte de lo guardado, con `updateProgress` o con la vista de su isla.
 */
export const writeProgress = (storage: ProgressStorage, progress: Progress): boolean =>
  saveProgress(storage, progress) !== null

/** `writeProgress`, con el texto que quedó guardado, o `null` si no se pudo. */
export function saveProgress(
  storage: ProgressStorage,
  progress: Progress,
  other = false,
): string | null {
  const before = readText(storage, PROGRESS_KEY)
  if (before === undefined) return null
  const after = trailed(progress, before, other)
  if (writeText(storage, PROGRESS_KEY, after) !== 'ok') return null
  tell(before, after, storage, true)
  announce()
  return after
}

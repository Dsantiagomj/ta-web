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

/**
 * El progreso de una isla abierta. Otra pestaña puede guardar sin que esta se entere a tiempo (la
 * página dormía en la caché de «atrás»): quien va a cambiar algo pide antes `changed()` y parte de
 * ahí; si no, su copia vieja borraría lo que guardó la otra. Una lectura que falla no es «no hay
 * nada»: solo se escribe encima de lo que aquí se leyó.
 */
export function openProgress(storage: ProgressStorage) {
  /** Lo último leído o escrito aquí; `undefined` si aún no se pudo leer. */
  let seen: string | null | undefined
  const text = () => readText(storage, PROGRESS_KEY)
  /** Lo guardado, si ya no es lo último que se leyó o escribió aquí. */
  const changed = (): Progress | undefined => {
    const now = text()
    if (now === undefined || now === seen) return undefined
    seen = now
    return parseProgress(now)
  }
  return {
    /** Lo guardado al abrir; vacío si no se pudo leer. */
    initial: changed() ?? emptyProgress(),
    changed,
    /** `writeProgress`, solo si lo guardado sigue siendo lo que se leyó; false si no. */
    write(progress: Progress): boolean {
      if (seen === undefined || text() !== seen) return false
      if (!writeProgress(storage, progress)) return false
      seen = progressKey.text(progress)
      return true
    },
  }
}

type ProgressWriteListener = (
  before: string | null,
  after: string,
  storage: ProgressStorage,
) => void

const writeListeners = new Set<ProgressWriteListener>()

/**
 * Avisa de cada guardado del progreso, con lo de antes, lo de después y dónde se guardó (la
 * sincronización con la cuenta, PROG-5, saca de ahí lo que cambió). Todo guardado pasa por `writeProgress`, así que
 * nadie más tiene que avisar. Devuelve cómo dejar de escuchar.
 */
export function onProgressWrite(listener: ProgressWriteListener): () => void {
  writeListeners.add(listener)
  return () => void writeListeners.delete(listener)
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
 * Las islas, que además lo enseñan, escriben por su vista (follow.ts).
 */
export function updateProgress(
  storage: ProgressStorage,
  change: (current: Progress) => Progress,
): boolean {
  const text = readText(storage, PROGRESS_KEY)
  if (text === undefined) return false
  const current = progressKey.parse(text)
  const next = change(current)
  return next === current || writeProgress(storage, next)
}

/**
 * Guarda el progreso y avisa; false si el navegador no deja guardarlo, o leer lo que ya hay. Solo
 * para el almacén: escribe quien parte de lo guardado, con `updateProgress` o con la vista de su isla.
 */
export function writeProgress(storage: ProgressStorage, progress: Progress): boolean {
  const after = progressKey.text(progress)
  const before = readText(storage, PROGRESS_KEY)
  if (before === undefined || writeText(storage, PROGRESS_KEY, after) !== 'ok') return false
  for (const listener of [...writeListeners]) {
    try {
      listener(before, after, storage)
    } catch (error) {
      console.error(error)
    }
  }
  announce()
  return true
}

// La cola de escrituras que aún no ha recibido el servidor (PROG-5) y el estado de la
// sincronización, los dos en localStorage para que sobrevivan a cerrar la pestaña y los vean
// todas las pestañas (una sola envía; ver sync.ts). Sin localStorage no hay cola y la checklist sigue
// funcionando en el navegador.
import { LOCK_KEY, QUEUE_KEY, STATE_KEY } from '@/lib/browser-storage/keys'
import {
  jsonText,
  readKey,
  removeKey,
  writeKey,
  type StorageLike,
  type StoredKey,
} from '@/lib/browser-storage/storage'

import { slotKey, isEntry, type SyncEntry } from './entries'

export { LOCK_KEY, QUEUE_KEY, STATE_KEY }

export type SyncStorage = StorageLike

const queueKey: StoredKey<SyncEntry[]> = {
  name: QUEUE_KEY,
  parse: jsonText((raw) => {
    const entries = (raw as { e?: unknown } | null)?.e
    return Array.isArray(entries) ? entries.filter(isEntry) : []
  }),
  text: (entries) => JSON.stringify({ v: 1, e: entries }),
}

/** Lo que queda por enviar, por clave: de cada una vale lo último que se escribió. */
export const readQueue = (storage: Pick<SyncStorage, 'getItem'>): SyncEntry[] =>
  readKey(storage, queueKey)

function writeQueue(storage: SyncStorage, entries: SyncEntry[]): boolean {
  if (entries.length === 0) return removeKey(storage, QUEUE_KEY)
  return writeKey(storage, queueKey, entries) === 'ok'
}

/**
 * Apunta cambios en la cola: una clave que ya estaba se sustituye por la nueva. `false` si no
 * cupieron: entonces la cola sigue como estaba y lo que se apuntaba solo está en el progreso.
 * `pick`: cuál vale si la clave ya estaba; `latest` solo para lo que se acaba de marcar.
 */
export function enqueue(
  storage: Omit<SyncStorage, 'removeItem'>,
  entries: SyncEntry[],
  pick = newest,
): boolean {
  if (entries.length === 0) return true
  return writeKey(storage, queueKey, pick([...readQueue(storage), ...entries])) === 'ok'
}

/** Una entrada por clave: la última de la lista. */
export const latest = (entries: SyncEntry[]): SyncEntry[] => [
  ...new Map(entries.map((entry) => [slotKey(entry), entry])).values(),
]

/**
 * Una entrada por clave: la más reciente. Para mezclar lo leído del progreso guardado, que puede ser
 * más viejo que lo que no cupo encima (desmarcar). Lo recién marcado va con `latest`: es lo último
 * aunque el reloj del equipo haya ido hacia atrás.
 */
export const newest = (entries: SyncEntry[]): SyncEntry[] =>
  latest([...entries].sort((a, b) => a.at - b.at))

/** Lo que queda de `entries` sin lo ya enviado: lo que cambió mientras tanto (otra entrada en la misma clave) sigue. */
export function withoutSent(entries: SyncEntry[], sent: SyncEntry[]): SyncEntry[] {
  const done = new Map(sent.map((entry) => [slotKey(entry), JSON.stringify(entry)]))
  return entries.filter((entry) => done.get(slotKey(entry)) !== JSON.stringify(entry))
}

/** Quita de la cola lo que el servidor ya tiene. */
export function dequeue(storage: SyncStorage, sent: SyncEntry[]): void {
  writeQueue(storage, withoutSent(readQueue(storage), sent))
}

export function clearQueue(storage: SyncStorage): void {
  removeKey(storage, QUEUE_KEY)
}

export interface SyncState {
  v: 1
  /** El perfil de esta cuenta al que sirve este navegador. */
  profile?: string
  /** Hasta cuándo no se pide nada al servidor (ms): lo que dijo su 429. */
  retryAt?: number
  /**
   * El `at` más reciente de lo apuntado: todo lo del navegador con un `at` igual o menor ya
   * está en la cola o en el servidor. Lo posterior se marcó sin sincronizador y sale al arrancar.
   */
  capturedAt?: number
  /** El miembro dijo «No importar» al entrar la primera vez en este navegador. */
  declined?: true
  /** El diálogo de importar está abierto y aún no se ha elegido: no se envía ni se borra nada. */
  pending?: true
  /**
   * Al elegir en el diálogo de importar se dejó algo fuera de la cuenta («No importar» o solo
   * una parte). Cerrar sesión lo borraría del navegador, así que antes pregunta (signout.ts).
   */
  leftOut?: true
  /**
   * El personaje al que se importó lo de este navegador en el diálogo (UX-01). Lo antiguo de
   * silvestre-checklist solo pasa a él (`legacyHeld`, checklists/progress/legacy-keys.ts).
   */
  importTarget?: string
  /**
   * La importación que se puede deshacer (UX-02) a la que van los envíos de la cola mientras
   * tenga algo: la empieza el diálogo o cerrar sesión, y el sincronizador la olvida al vaciar la
   * cola o cuando el servidor dice que ya no está abierta (`invalid_import`).
   */
  importId?: string
}

const stateKey: StoredKey<SyncState> = {
  name: STATE_KEY,
  parse: jsonText((raw) => {
    if (typeof raw !== 'object' || raw === null) return { v: 1 }
    const { profile, retryAt, capturedAt, declined, pending, leftOut, importTarget, importId } =
      raw as Record<string, unknown>
    return {
      v: 1,
      ...(typeof profile === 'string' && { profile }),
      ...(typeof retryAt === 'number' && Number.isFinite(retryAt) && { retryAt }),
      ...(typeof capturedAt === 'number' && Number.isFinite(capturedAt) && { capturedAt }),
      ...(declined === true && { declined: true as const }),
      ...(pending === true && { pending: true as const }),
      ...(leftOut === true && { leftOut: true as const }),
      ...(typeof importTarget === 'string' && { importTarget }),
      ...(typeof importId === 'string' && { importId }),
    }
  }),
  text: JSON.stringify,
}

export const readState = (storage: Pick<SyncStorage, 'getItem'>): SyncState =>
  readKey(storage, stateKey)

/** `false` si no se pudo guardar: sigue el de antes. */
export function writeState(storage: SyncStorage, state: SyncState): boolean {
  return writeKey(storage, stateKey, state) === 'ok'
}

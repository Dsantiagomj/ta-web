// La cola de escrituras que aún no ha recibido el servidor (PROG-5) y el estado de la
// sincronización, los dos en localStorage para que sobrevivan a cerrar la pestaña y los vean
// todas las pestañas (una sola envía; ver sync.ts). Como el resto del progreso, todo acceso va en
// try/catch: sin localStorage no hay cola y la checklist sigue funcionando en el navegador.
import { slotKey, isEntry, type SyncEntry } from './entries'

export const QUEUE_KEY = 'ta-web:progress-queue'
export const STATE_KEY = 'ta-web:progress-sync'
export const LOCK_KEY = 'ta-web:progress-sync-lock'

export interface SyncStorage {
  getItem(key: string): string | null
  setItem(key: string, value: string): void
  removeItem(key: string): void
}

/** Lo que queda por enviar, por clave: de cada una vale lo último que se escribió. */
export function readQueue(storage: SyncStorage): SyncEntry[] {
  try {
    const raw: unknown = JSON.parse(storage.getItem(QUEUE_KEY) ?? 'null')
    if (typeof raw !== 'object' || raw === null || !Array.isArray((raw as { e?: unknown }).e)) {
      return []
    }
    return (raw as { e: unknown[] }).e.filter(isEntry)
  } catch {
    return []
  }
}

function writeQueue(storage: SyncStorage, entries: SyncEntry[]): boolean {
  try {
    if (entries.length === 0) storage.removeItem(QUEUE_KEY)
    else storage.setItem(QUEUE_KEY, JSON.stringify({ v: 1, e: entries }))
    return true
  } catch {
    return false
  }
}

/** Apunta cambios en la cola: una clave que ya estaba se sustituye por la nueva. */
export function enqueue(storage: SyncStorage, entries: SyncEntry[]): void {
  if (entries.length === 0) return
  const bySlot = new Map(readQueue(storage).map((entry) => [slotKey(entry), entry]))
  for (const entry of entries) bySlot.set(slotKey(entry), entry)
  writeQueue(storage, [...bySlot.values()])
}

/**
 * Quita de la cola lo que el servidor ya tiene. Lo que cambió mientras se enviaba (otra entrada
 * en la misma clave) se queda.
 */
export function dequeue(storage: SyncStorage, sent: SyncEntry[]): void {
  const done = new Map(sent.map((entry) => [slotKey(entry), JSON.stringify(entry)]))
  writeQueue(
    storage,
    readQueue(storage).filter((entry) => done.get(slotKey(entry)) !== JSON.stringify(entry)),
  )
}

export function clearQueue(storage: SyncStorage): void {
  try {
    storage.removeItem(QUEUE_KEY)
  } catch {
    // Sin localStorage no hay cola que borrar.
  }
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

export function readState(storage: SyncStorage): SyncState {
  try {
    const raw: unknown = JSON.parse(storage.getItem(STATE_KEY) ?? 'null')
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
  } catch {
    return { v: 1 }
  }
}

export function writeState(storage: SyncStorage, state: SyncState): void {
  try {
    storage.setItem(STATE_KEY, JSON.stringify(state))
  } catch {
    // Sin localStorage el estado vive solo hasta cerrar la pestaña.
  }
}

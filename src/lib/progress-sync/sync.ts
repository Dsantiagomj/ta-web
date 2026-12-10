// El sincronizador del progreso (PROG-5; AGENTS.md, Members and progress). Lo arranca
// `start.ts` solo cuando /api/me dice que hay sesión, así que con las cuentas apagadas o sin
// sesión este código no se descarga.
//
// - Las escrituras se apuntan solas: las islas guardan `ta-web:progress` con `setItem` y este
//   módulo mira ese guardado (`installWriteHook`), saca lo que cambió y lo deja en la cola
//   (queue.ts), en localStorage. Se envía con un retraso (debounce) y, sin él, al ocultar la
//   pestaña (`visibilitychange`) o cerrarla (`pagehide`).
// - Sin red, o con el servidor caído, la cola se queda y se reintenta con espera creciente y
//   al volver la red. Con un 429 se espera lo que diga `Retry-After`; con un 401 se deja de
//   sincronizar y la cola se queda.
// - Un solo envío a la vez entre todas las pestañas: Web Locks si el navegador los tiene y, si no,
//   un préstamo con caducidad en localStorage (el que ven todas las pestañas).
// - Traer lo del servidor: todo al arrancar, lo nuevo al volver a la pestaña, y se mezcla con
//   `mergeProgress`, nunca a mano.
import { mergeProgress } from '@/lib/checklists/progress/merge'
import {
  PROGRESS_KEY,
  parseProgress,
  readProgress,
  writeProgress,
} from '@/lib/checklists/progress/store'

import { changedEntries, chunkEntries, fromEntries, type SyncEntry } from './entries'
import {
  LOCK_KEY,
  dequeue,
  enqueue,
  readQueue,
  readState,
  writeState,
  type SyncStorage,
} from './queue'
import { pullEntries, pushEntries, type FetchLike } from './transport'

export const FLUSH_DELAY_MS = 1500
const LEASE_MS = 20_000
const LOCK_NAME = 'ta-web:progress-sync'
const MAX_BACKOFF_MS = 60_000
/** La hora de un envío que la pestaña se queda esperando al cerrar sesión. */
const WAIT_LOCK_MS = 8_000

export type FlushResult =
  /** La cola quedó vacía. */
  | 'ok'
  /** Otra pestaña está enviando y no se esperó. */
  | 'busy'
  /** No se pudo (red, servidor): la cola sigue ahí y se reintenta. */
  | 'retry'
  | 'rate-limited'
  /** La sesión ya no vale o el servidor no atiende: sincronización parada, cola intacta. */
  | 'stopped'

export interface SyncDeps {
  storage: SyncStorage
  fetch: FetchLike
  now?: () => number
  /** `navigator.locks`, o nada. */
  locks?: LockManager | null
  /** Un identificador de esta pestaña para el préstamo de reserva. */
  tabId?: string
  win?: Pick<Window, 'addEventListener' | 'removeEventListener' | 'dispatchEvent'>
  doc?: Pick<Document, 'addEventListener' | 'removeEventListener' | 'visibilityState'>
}

export interface Sync {
  /** Envía la cola. Con `wait`, espera su turno si otra pestaña envía (cerrar sesión). */
  flush(options?: { wait?: boolean; keepalive?: boolean }): Promise<FlushResult>
  /** Trae y mezcla lo del servidor. */
  pull(since?: number): Promise<'ok' | 'retry' | 'rate-limited' | 'stopped'>
  start(): void
  stop(): void
  readonly stopped: boolean
}

type WriteListener = (before: string | null, after: string) => void

/** Quien escucha los guardados de `ta-web:progress`; el prototipo de Storage se parchea una vez. */
const writeListeners = new Set<WriteListener>()
let prototypePatched = false

function patchStoragePrototype(proto: { setItem: (key: string, value: string) => void }) {
  if (prototypePatched) return
  prototypePatched = true
  const original = proto.setItem
  proto.setItem = function (this: Storage, key: string, value: string) {
    // `localStorage` y `sessionStorage` comparten prototipo: la de sesión no cuenta.
    if (key !== PROGRESS_KEY || writeListeners.size === 0 || this === sessionStorageOrNull()) {
      return original.call(this, key, value)
    }
    let before: string | null = null
    try {
      before = this.getItem(key)
    } catch {
      // Sin lectura no hay con qué comparar: se apunta todo lo guardado.
    }
    original.call(this, key, value)
    for (const listener of [...writeListeners]) {
      try {
        listener(before, String(value))
      } catch (error) {
        console.error(error)
      }
    }
  }
}

/**
 * Mira lo que se guarda en `ta-web:progress` con `setItem` y avisa con lo que cambió. Las islas
 * (checklist, almas) escriben directamente en localStorage; esta es la única forma de apuntarlo
 * sin tocar cada una. Devuelve cómo dejar de mirar.
 */
export function installWriteHook(
  storage: Storage | SyncStorage,
  onWrite: WriteListener,
): () => void {
  if (typeof Storage !== 'undefined' && storage instanceof Storage) {
    patchStoragePrototype(Object.getPrototypeOf(storage))
    writeListeners.add(onWrite)
    return () => void writeListeners.delete(onWrite)
  }
  // Un almacén que no es el del navegador (las pruebas): se envuelve su propio `setItem`.
  const target = storage as SyncStorage
  const original = target.setItem
  const patched = (key: string, value: string) => {
    const before = key === PROGRESS_KEY ? target.getItem(key) : null
    original.call(target, key, value)
    if (key === PROGRESS_KEY) onWrite(before, value)
  }
  target.setItem = patched
  return () => {
    if (target.setItem === patched) target.setItem = original
  }
}

function sessionStorageOrNull(): Storage | null {
  try {
    return window.sessionStorage
  } catch {
    return null
  }
}

export function createSync(deps: SyncDeps): Sync {
  const { storage } = deps
  const now = deps.now ?? Date.now
  const win = deps.win ?? (typeof window === 'undefined' ? undefined : window)
  const doc = deps.doc ?? (typeof document === 'undefined' ? undefined : document)
  const locks =
    deps.locks === undefined
      ? typeof navigator === 'undefined'
        ? null
        : (navigator.locks ?? null)
      : deps.locks
  const tabId = deps.tabId ?? Math.random().toString(36).slice(2)

  let stopped = false
  let started = false
  let applying = false
  let timer: ReturnType<typeof setTimeout> | undefined
  let failures = 0
  let lastPull: number | undefined
  let unhook: (() => void) | undefined

  const clearTimer = () => {
    if (timer !== undefined) clearTimeout(timer)
    timer = undefined
  }
  const schedule = (delay = FLUSH_DELAY_MS) => {
    if (stopped) return
    clearTimer()
    timer = setTimeout(() => void flush(), delay)
  }

  /** Corre `run` con el turno de enviar: el candado, o el préstamo de reserva. */
  async function withTurn<T>(wait: boolean, run: () => Promise<T>): Promise<{ value: T } | null> {
    if (locks) {
      return locks.request(LOCK_NAME, { ifAvailable: !wait }, async (lock) =>
        lock ? { value: await run() } : null,
      )
    }
    const take = () => {
      try {
        const lease = JSON.parse(storage.getItem(LOCK_KEY) ?? 'null') as {
          id?: string
          until?: number
        } | null
        if (lease && lease.id !== tabId && (lease.until ?? 0) > now()) return false
        storage.setItem(LOCK_KEY, JSON.stringify({ id: tabId, until: now() + LEASE_MS }))
        return (
          (JSON.parse(storage.getItem(LOCK_KEY) ?? 'null') as { id?: string } | null)?.id === tabId
        )
      } catch {
        // Sin localStorage no hay otra pestaña que ver: se envía.
        return true
      }
    }
    const give = Date.now() + WAIT_LOCK_MS
    while (!take()) {
      if (!wait || Date.now() > give) return null
      await new Promise((resolve) => setTimeout(resolve, 100))
    }
    try {
      return { value: await run() }
    } finally {
      try {
        storage.removeItem(LOCK_KEY)
      } catch {
        // Nada que soltar.
      }
    }
  }

  const halt = () => {
    stopped = true
    clearTimer()
  }

  /** Envía un trozo; si el servidor rechaza alguna entrada, parte el trozo hasta soltar la que falla. */
  async function send(chunk: SyncEntry[], keepalive: boolean): Promise<FlushResult> {
    const result = await pushEntries(chunk, deps.fetch, { keepalive })
    switch (result.status) {
      case 'ok':
        dequeue(storage, chunk)
        failures = 0
        return 'ok'
      case 'unauthorized':
      case 'stop':
        halt()
        return 'stopped'
      case 'rate-limited': {
        const state = readState(storage)
        writeState(storage, { ...state, retryAt: now() + result.retryAfterMs })
        schedule(result.retryAfterMs)
        return 'rate-limited'
      }
      case 'retry':
        failures += 1
        schedule(Math.min(MAX_BACKOFF_MS, FLUSH_DELAY_MS * 2 ** failures))
        return 'retry'
      case 'rejected': {
        if (chunk.length === 1) {
          // Una entrada que el servidor no admite nunca se admitirá: se suelta para no atascar la cola.
          dequeue(storage, chunk)
          return 'ok'
        }
        const middle = Math.ceil(chunk.length / 2)
        for (const part of [chunk.slice(0, middle), chunk.slice(middle)]) {
          const outcome = await send(part, keepalive)
          if (outcome !== 'ok') return outcome
        }
        return 'ok'
      }
    }
  }

  async function flush(
    options: { wait?: boolean; keepalive?: boolean } = {},
  ): Promise<FlushResult> {
    if (stopped) return 'stopped'
    const turn = await withTurn(options.wait === true, async (): Promise<FlushResult> => {
      const wait = (readState(storage).retryAt ?? 0) - now()
      if (wait > 0) {
        schedule(wait)
        return 'rate-limited'
      }
      const queued = readQueue(storage)
      for (const chunk of chunkEntries(queued)) {
        const outcome = await send(chunk, options.keepalive === true)
        if (outcome !== 'ok') return outcome
      }
      return 'ok'
    })
    return turn ? turn.value : 'busy'
  }

  async function pull(since?: number): Promise<'ok' | 'retry' | 'rate-limited' | 'stopped'> {
    if (stopped) return 'stopped'
    const wait = (readState(storage).retryAt ?? 0) - now()
    if (wait > 0) return 'rate-limited'
    const result = await pullEntries(deps.fetch, since)
    if (result.status === 'unauthorized' || result.status === 'stop') {
      halt()
      return 'stopped'
    }
    if (result.status === 'rate-limited') {
      writeState(storage, { ...readState(storage), retryAt: now() + result.retryAfterMs })
      return 'rate-limited'
    }
    if (result.status === 'retry') return 'retry'
    // Un poco antes de la hora del servidor: mezclar es idempotente y un reloj torcido no pierde nada.
    lastPull = result.now - 5 * 60_000
    const local = readProgress(storage)
    const merged = mergeProgress(local, fromEntries(result.entries))
    if (changedEntries(local, merged).length > 0) {
      applying = true
      try {
        writeProgress(storage, { ...merged, migrated: local.migrated })
      } finally {
        applying = false
      }
      // Quien pintó el progreso antes de traerlo lo repinta con este aviso (los `storage`
      // de verdad solo llegan a las otras pestañas).
      win?.dispatchEvent(new StorageEvent('storage', { key: PROGRESS_KEY }))
    }
    return 'ok'
  }

  const onVisibility = () => {
    if (doc?.visibilityState === 'hidden') {
      clearTimer()
      void flush({ keepalive: true })
    } else {
      void flush().then(() => pull(lastPull))
    }
  }
  const onPageHide = () => {
    clearTimer()
    void flush({ keepalive: true })
  }
  const onOnline = () => {
    failures = 0
    void flush().then(() => pull(lastPull))
  }

  return {
    flush,
    pull,
    get stopped() {
      return stopped
    },
    start() {
      if (started || stopped) return
      started = true
      unhook = installWriteHook(storage, (before, after) => {
        if (applying) return
        const delta = changedEntries(parseProgress(before), parseProgress(after))
        if (delta.length === 0) return
        // Parada (401), la cola sigue creciendo: se envía cuando la sesión vuelva.
        enqueue(storage, delta)
        schedule()
      })
      doc?.addEventListener('visibilitychange', onVisibility)
      win?.addEventListener('pagehide', onPageHide)
      win?.addEventListener('online', onOnline)
      // Lo que quedó en la cola de otra visita sale ya; luego se trae todo lo del servidor.
      void flush().then(() => pull())
    },
    stop() {
      halt()
      started = false
      unhook?.()
      unhook = undefined
      doc?.removeEventListener('visibilitychange', onVisibility)
      win?.removeEventListener('pagehide', onPageHide)
      win?.removeEventListener('online', onOnline)
    },
  }
}

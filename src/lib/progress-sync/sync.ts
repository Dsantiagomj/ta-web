// El sincronizador del progreso (PROG-5; AGENTS.md, Members and progress). Lo arranca
// `start.ts` solo cuando /api/me dice que hay sesión, así que con las cuentas apagadas o sin
// sesión este código no se descarga.
//
// - Las escrituras se apuntan solas: todo guardado de `ta-web:progress` pasa por su almacén y
//   este módulo lo escucha (`onProgressWrite`), saca lo que cambió y lo deja en la cola
//   (queue.ts), en localStorage. Se envía con un retraso (debounce) y, sin él ni esperar turno, al
//   ocultar la pestaña (`visibilitychange`) o cerrarla (`pagehide`).
// - Sin red, o con el servidor caído, la cola se queda y se reintenta con espera creciente y
//   al volver la red. Con un 429 se espera lo que diga `Retry-After`; con un 401 se deja de
//   sincronizar y la cola se queda.
// - Salvo al irse, un solo envío a la vez entre todas las pestañas: Web Locks si el navegador los
//   tiene y, si no, un préstamo con caducidad en localStorage (el que ven todas las pestañas).
// - Traer lo del servidor: todo al arrancar, lo nuevo al volver a la pestaña, y se mezcla con
//   `mergeProgress`, nunca a mano.
import { LOCK_KEY, PROGRESS_KEY } from '@/lib/browser-storage/keys'
import {
  jsonText,
  readText,
  removeKey,
  writeKey,
  type StoredKey,
} from '@/lib/browser-storage/storage'
import { mergeProgress } from '@/lib/checklists/progress/merge'
import {
  commitProgress,
  onProgressWrite,
  parseProgress,
  readProgress,
  updateProgress,
} from '@/lib/checklists/progress/store'

import { changedEntries, chunkEntries, fromEntries, toEntries, type SyncEntry } from './entries'
import {
  dequeue,
  enqueue,
  latest,
  newest,
  readQueue,
  readState,
  withoutSent,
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

/** El préstamo de reserva: qué pestaña envía y hasta cuándo. */
interface Lease {
  id?: string
  until?: number
}
const leaseKey: StoredKey<Lease | null> = {
  name: LOCK_KEY,
  parse: jsonText((raw) => raw as Lease | null),
  text: JSON.stringify,
}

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
  /**
   * Si un guardado del progreso es de este almacén. Por defecto, solo el mismo objeto; en el
   * navegador todo guardado acaba en el único localStorage (start.ts).
   */
  ownsWrite?: (written: unknown) => boolean
  fetch: FetchLike
  now?: () => number
  /** `navigator.locks`, o nada. */
  locks?: LockManager | null
  /** Un identificador de esta pestaña para el préstamo de reserva. */
  tabId?: string
  win?: Pick<Window, 'addEventListener' | 'removeEventListener'>
  doc?: Pick<Document, 'addEventListener' | 'removeEventListener' | 'visibilityState'>
}

export interface Sync {
  /**
   * Envía la cola y lo que no cupo en ella. Con `wait`, espera su turno si otra pestaña envía
   * (cerrar sesión). `extra`: más que enviar que tampoco cupo. `importId`: la importación a la que
   * va, si no hubo sitio para apuntarla en el estado.
   */
  flush(options?: {
    wait?: boolean
    keepalive?: boolean
    extra?: SyncEntry[]
    importId?: string
  }): Promise<FlushResult>
  /** Lo que no cupo en la cola, o ya no está en ella, y no consta enviado: solo lo sabe esta pestaña. */
  readonly unsaved: SyncEntry[]
  /** Trae y mezcla lo del servidor. */
  pull(since?: number): Promise<'ok' | 'retry' | 'rate-limited' | 'stopped'>
  /** `unsaved`: lo que otro sincronizador de esta pestaña dejó sin enviar y no cupo en la cola. */
  start(unsaved?: SyncEntry[]): void
  stop(): void
  readonly stopped: boolean
}

/** Sube `capturedAt` hasta el `at` más reciente de estas entradas. */
function markCaptured(storage: SyncStorage, entries: SyncEntry[]): void {
  if (entries.length === 0) return
  const state = readState(storage)
  const latest = Math.max(state.capturedAt ?? 0, ...entries.map((entry) => entry.at))
  if (latest !== state.capturedAt) writeState(storage, { ...state, capturedAt: latest })
}

/**
 * Baja `capturedAt` a antes de estas entradas, que no cupieron en la cola: así cualquier pestaña,
 * o la próxima carga, ve en el progreso que les falta salir. Es la misma clave con otro número, que
 * no pide más sitio. Con algo dejado fuera de la cuenta (`leftOut`) no se toca, porque lo daría por
 * pendiente; ahí cerrar sesión pregunta antes de borrar.
 */
function unmarkCaptured(storage: SyncStorage, entries: SyncEntry[]): void {
  const state = readState(storage)
  if (state.capturedAt === undefined || state.leftOut) return
  const before = Math.min(...entries.map((entry) => entry.at)) - 1
  if (before < state.capturedAt) writeState(storage, { ...state, capturedAt: Math.max(0, before) })
}

/** Lo del progreso posterior a `capturedAt`, hasta `until`: aún no está en la cola ni enviado. */
function notCaptured(storage: SyncStorage, until = Infinity): SyncEntry[] {
  const since = readState(storage).capturedAt ?? 0
  return toEntries(readProgress(storage)).filter((entry) => entry.at > since && entry.at <= until)
}

/**
 * Apunta en la cola lo del navegador posterior a `capturedAt`: lo que se marcó mientras no
 * había sincronizador (sin red al cargar, la sesión caducada). Sin esto, cerrar sesión lo
 * borraría sin que el servidor lo tuviera. Lo usan el arranque y `sendAll`. Devuelve lo que no
 * cupo en la cola: no cuenta como apuntado y hay que enviarlo desde aquí (`extra` de `flush`).
 */
export function captureUnsent(storage: SyncStorage): SyncEntry[] {
  const unsent = notCaptured(storage)
  if (!enqueue(storage, unsent)) return unsent
  markCaptured(storage, unsent)
  return []
}

/** El progreso tal como está guardado, para saber si cambió; `undefined` si no se puede leer. */
export const progressText = (storage: SyncStorage): string | null | undefined =>
  readText(storage, PROGRESS_KEY)

/** Intentos de enviarlo todo: si mientras se envía se marca algo más, se envía también. */
const SEND_ROUNDS = 3

/**
 * Envía todo lo de este navegador antes de quitarlo de él (cerrar sesión, cambiar de personaje).
 * `all` si la cuenta lo tiene todo: la cola vacía no basta, porque con el navegador lleno algo
 * pudo no caber en ella. `text` es el progreso que se envió. `unsaved`: lo que no cupo antes;
 * `importId`, como en `flush`.
 */
export async function sendAll(
  storage: SyncStorage,
  sync: Sync,
  unsaved: SyncEntry[] = [],
  importId?: string,
): Promise<{ result: FlushResult; all: boolean; text: string | null | undefined }> {
  let extra = unsaved
  for (let round = 1; ; round += 1) {
    extra = [...extra, ...captureUnsent(storage)]
    const text = progressText(storage)
    const result = await sync.flush({
      wait: true,
      ...(extra.length > 0 && { extra }),
      ...(importId && { importId }),
    })
    const all =
      (result === 'ok' || extra.length === 0) &&
      !sync.unsaved?.length &&
      readQueue(storage).length === 0 &&
      text !== undefined &&
      progressText(storage) === text
    if (all || result !== 'ok' || round === SEND_ROUNDS) return { result, all, text }
    extra = []
  }
}

export function createSync(deps: SyncDeps): Sync {
  const ownsWrite = deps.ownsWrite ?? ((written: unknown) => written === deps.storage)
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
  /** Lo que no cupo en la cola (el navegador, lleno): se envía desde aquí. */
  let unsaved: SyncEntry[] = []
  /** De qué personaje es: si este navegador pasa a otro, ya no se envía a su nombre. */
  let unsavedOf: string | undefined
  /** La importación a la que va lo que no cupo: solo mientras quede algo en `unsaved`. */
  let unnoted: string | undefined
  /**
   * Lo que esta pestaña apuntó en la cola y aún no consta enviado, y de qué personaje es. Otra
   * pestaña que apunta a la vez puede pisar la cola sin haberlo visto, y nadie más lo sabría. Si ya
   * lo envió ella, enviarlo otra vez no cambia nada.
   */
  let noted: SyncEntry[] = []
  let notedOf: string | undefined
  let unhook: (() => void) | undefined

  const clearTimer = () => {
    if (timer !== undefined) clearTimeout(timer)
    timer = undefined
  }
  const schedule = (delay = FLUSH_DELAY_MS) => {
    if (stopped) return
    clearTimer()
    timer = setTimeout(() => {
      // Otra pestaña está enviando, quizá sin lo de esta.
      void flush().then((result) => result === 'busy' && ownNotes().length > 0 && schedule())
    }, delay)
  }

  /** Corre `run` con el turno de enviar: el candado, o el préstamo de reserva. */
  async function withTurn<T>(wait: boolean, run: () => Promise<T>): Promise<{ value: T } | null> {
    if (locks) {
      return locks.request(LOCK_NAME, { ifAvailable: !wait }, async (lock) =>
        lock ? { value: await run() } : null,
      )
    }
    const take = () => {
      // Sin localStorage, o con algo roto en la clave, no hay otra pestaña que ver: se envía.
      const saved = readText(storage, LOCK_KEY)
      if (saved === undefined) return true
      const lease = leaseKey.parse(saved)
      if (lease && lease.id !== tabId && (lease.until ?? 0) > now()) return false
      const mine: Lease = { id: tabId, until: now() + LEASE_MS }
      if (writeKey(storage, leaseKey, mine) !== 'ok') return true
      return leaseKey.parse(readText(storage, LOCK_KEY) ?? null)?.id === tabId
    }
    const give = Date.now() + WAIT_LOCK_MS
    while (!take()) {
      if (!wait || Date.now() > give) return null
      await new Promise((resolve) => setTimeout(resolve, 100))
    }
    try {
      return { value: await run() }
    } finally {
      removeKey(storage, LOCK_KEY)
    }
  }

  const halt = () => {
    stopped = true
    clearTimer()
  }

  const hold = (entries: SyncEntry[]) => {
    unsaved = entries
    if (entries.length === 0) unnoted = undefined
  }
  /** Guarda aparte lo que no cupo en la cola, con lo que ya hubiera del mismo personaje. */
  const keep = (entries: SyncEntry[], pick = newest) => {
    const { profile } = readState(storage)
    if (unsavedOf !== profile) hold([])
    hold(pick([...unsaved, ...entries]))
    unsavedOf = profile
  }
  /** `noted`, mientras el personaje siga siendo el suyo. */
  const ownNotes = () => {
    if (notedOf !== readState(storage).profile) noted = []
    return noted
  }
  /**
   * Lo que falta por enviar: la cola con lo que no cupo y lo que otra pestaña pisó; de una misma
   * clave, lo más reciente.
   */
  const pending = () => {
    keep([])
    const queued = readQueue(storage)
    const missing = [...unsaved, ...withoutSent(ownNotes(), queued)]
    if (missing.length === 0) return queued
    return newest([...queued, ...missing])
  }
  /**
   * `enqueue`, con la importación a la que va lo que no cupo: lo uno sin lo otro lo enviaría fuera
   * de ella, o metería en ella lo de otra pestaña. Tampoco pisa una distinta que esté a medias.
   */
  const enqueueAll = (entries: SyncEntry[]) => {
    const state = readState(storage)
    if (!unnoted || state.importId === unnoted) return enqueue(storage, entries, latest)
    if (state.importId || !writeState(storage, { ...state, importId: unnoted })) return false
    if (enqueue(storage, entries, latest)) return true
    writeState(storage, state)
    return false
  }
  /**
   * Apunta en la cola; lo que no cabe se queda aquí y entra, junto, cuando haya sitio. Va también
   * lo anterior que otra pestaña no pudo apuntar: subir `capturedAt` lo daría por enviado. Sin
   * personaje atado, no: otra pestaña cerró la sesión y lo que hay es del navegador, no de la cuenta.
   */
  const note = (entries: SyncEntry[]) => {
    const waiting = pending()
    const until = Math.max(...[...unsaved, ...entries].map((entry) => entry.at))
    const missed = readState(storage).profile ? notCaptured(storage, until) : []
    const before = [...waiting, ...missed].sort((a, b) => a.at - b.at)
    const all = [...before, ...entries]
    if (!enqueueAll(all)) {
      unmarkCaptured(storage, entries)
      return keep(entries, latest)
    }
    markCaptured(storage, [...unsaved, ...entries])
    noted = latest([...ownNotes(), ...unsaved, ...entries])
    notedOf = readState(storage).profile
    hold([])
  }
  const settle = (sent: SyncEntry[]) => {
    dequeue(storage, sent)
    noted = withoutSent(noted, sent)
    hold(withoutSent(unsaved, sent))
  }

  /**
   * Envía un trozo; si el servidor rechaza alguna entrada, parte el trozo hasta soltar la que falla.
   * `profile`: el personaje atado al empezar. Los reenvíos van al mismo aunque otra pestaña cambie de
   * personaje mientras tanto, y entonces sin la importación, que ya sería del otro.
   */
  async function send(
    chunk: SyncEntry[],
    keepalive: boolean,
    withoutImport = false,
    profile: string | null = readState(storage).profile ?? null,
  ): Promise<FlushResult> {
    const state = readState(storage)
    const importId =
      withoutImport || (state.profile ?? null) !== profile ? undefined : (unnoted ?? state.importId)
    const result = await pushEntries(chunk, deps.fetch, {
      keepalive,
      ...(profile && { profile }),
      ...(importId && { importId }),
    })
    switch (result.status) {
      case 'import-closed': {
        // La importación se deshizo o caducó (UX-02): lo de la cola se guarda igual, sin ella.
        // El reenvío no la lleva aunque no se haya podido olvidar (localStorage lleno).
        const { importId: open, ...rest } = readState(storage)
        if (open === importId) writeState(storage, rest)
        unnoted = undefined
        return send(chunk, keepalive, true, profile)
      }
      case 'ok':
        settle(chunk)
        failures = 0
        return 'ok'
      case 'unauthorized':
      case 'stop':
      case 'profile-full':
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
      case 'read-only':
        // Ese personaje no guardará nada sin Premium: reintentar no sirve y atascaría la cola.
        settle(chunk)
        failures = 0
        return 'ok'
      case 'rejected': {
        // Lo que el servidor señaló nunca se admitirá: se suelta y lo demás se envía otra vez.
        const bad = new Set(result.indexes)
        settle(chunk.filter((_, index) => bad.has(index)))
        const rest = chunk.filter((_, index) => !bad.has(index))
        return rest.length > 0 ? send(rest, keepalive, withoutImport, profile) : 'ok'
      }
      case 'too-large': {
        if (chunk.length === 1) {
          // Una sola entrada que no cabe nunca cabrá: se suelta para no atascar la cola.
          settle(chunk)
          return 'ok'
        }
        const middle = Math.ceil(chunk.length / 2)
        for (const part of [chunk.slice(0, middle), chunk.slice(middle)]) {
          const outcome = await send(part, keepalive, withoutImport, profile)
          if (outcome !== 'ok') return outcome
        }
        return 'ok'
      }
    }
  }

  /** Envía todo lo pendiente. Lo llama quien tiene el turno, o quien no puede esperarlo (`onPageHide`). */
  async function drain(keepalive: boolean): Promise<FlushResult> {
    const { profile = null } = readState(storage)
    const queued = pending()
    // Lo que no está en la cola solo lo sabe esta pestaña: va delante y, al irse, sale todo a la vez.
    // El resto espera su respuesta, trozo a trozo: la cola sobrevive a la página.
    const onlyHere = withoutSent(queued, readQueue(storage))
    const first = new Set(onlyHere)
    queued.sort((a, b) => Number(first.has(b)) - Number(first.has(a)))
    const chunks = chunkEntries(queued)
    let together = keepalive ? Math.max(1, chunkEntries(onlyHere).length) : 1
    do {
      // En cada vuelta: sin turno, el 429 puede llegar por otro envío.
      const wait = (readState(storage).retryAt ?? 0) - now()
      if (wait > 0) {
        schedule(wait)
        return 'rate-limited'
      }
      // Siempre al personaje del que se leyó: sin turno, otra pestaña puede cambiarlo entre medias.
      const outcomes = await Promise.all(
        chunks.splice(0, together).map((chunk) => send(chunk, keepalive, false, profile)),
      )
      const failed = outcomes.find((outcome) => outcome !== 'ok')
      if (failed) return failed
      together = 1
    } while (chunks.length > 0)
    // Si este envío vació la cola, la importación ya subió todo: lo que se marque después no va
    // en ella. Con la cola ya vacía no hay nada suyo enviado todavía y se queda.
    const state = readState(storage)
    const same = (state.profile ?? null) === profile
    if (same && state.importId && queued.length > 0 && readQueue(storage).length === 0) {
      const { importId: _done, ...rest } = state
      writeState(storage, rest)
    }
    return 'ok'
  }

  async function flush(
    options: {
      wait?: boolean
      keepalive?: boolean
      extra?: SyncEntry[]
      importId?: string
    } = {},
  ): Promise<FlushResult> {
    keep(options.extra ?? [])
    if (options.importId && unsaved.length > 0) unnoted = options.importId
    if (stopped) return 'stopped'
    const turn = await withTurn(options.wait === true, () => drain(options.keepalive === true))
    return turn ? turn.value : 'busy'
  }

  async function pull(since?: number): Promise<'ok' | 'retry' | 'rate-limited' | 'stopped'> {
    if (stopped) return 'stopped'
    const wait = (readState(storage).retryAt ?? 0) - now()
    if (wait > 0) return 'rate-limited'
    const profile = readState(storage).profile
    const result = await pullEntries(deps.fetch, since, profile)
    // Otra pestaña puede cambiar de personaje sin detener este sincronizador.
    if (stopped || readState(storage).profile !== profile) return 'stopped'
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
    // Lo traído no sube `capturedAt`: sus `at` vienen de otros aparatos (con otro reloj) y
    // darían por apuntado lo que otra pestaña escribió sin sincronizador. A cambio, lo traído
    // más nuevo se reenvía una vez al arrancar; mezclar es idempotente.
    // Las islas se enteran al terminar, ya sin `applying`: lo que apunten entonces sí es nuevo.
    commitProgress(() => {
      applying = true
      try {
        updateProgress(storage, (local) => {
          const merged = mergeProgress(local, fromEntries(result.entries))
          const changed = changedEntries(local, merged).length > 0
          return changed ? { ...merged, migrated: local.migrated } : local
        })
      } finally {
        applying = false
      }
    })
    return 'ok'
  }

  /**
   * Al ocultar la pestaña o cerrarla: lo pendiente sale en este momento y sin turno, porque la página
   * puede morir antes de que conteste el candado y la cuenta no lo tendría hasta volver a la web.
   * Enviarlo dos veces no cambia nada, pero al irse suelen llegar los dos avisos seguidos: lo que ya
   * está saliendo no se repite.
   */
  let leaving: string | undefined
  const onPageHide = () => {
    clearTimer()
    if (stopped) return
    const all = JSON.stringify(pending())
    if (all === leaving) return
    leaving = all
    void drain(true).finally(() => {
      if (leaving === all) leaving = undefined
    })
  }
  const onVisibility = () => {
    if (doc?.visibilityState === 'hidden') onPageHide()
    else void flush().then(() => pull(lastPull))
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
    get unsaved() {
      // Sin nombre fuera de aquí: solo se da mientras el personaje siga siendo el suyo.
      const kept = unsavedOf === readState(storage).profile ? unsaved : []
      return [...kept, ...withoutSent(ownNotes(), readQueue(storage))]
    },
    start(left = []) {
      if (started || stopped) return
      started = true
      unhook = onProgressWrite((before, after, written, saved) => {
        if (applying || !ownsWrite(written)) return
        // Lo que no cupo en el navegador solo sale si se sabe de qué personaje es.
        if (!saved && !readState(storage).profile) return
        const delta = changedEntries(parseProgress(before), parseProgress(after))
        if (delta.length === 0) return
        // Parada (401), la cola sigue creciendo: se envía cuando la sesión vuelva.
        note(delta)
        schedule()
      })
      doc?.addEventListener('visibilitychange', onVisibility)
      win?.addEventListener('pagehide', onPageHide)
      win?.addEventListener('online', onOnline)
      // Lo marcado sin sincronizador (sin red al cargar, sesión caducada) entra en la cola; lo
      // que quedó en la cola de otra visita sale ya; luego se trae todo lo del servidor.
      keep([...left, ...captureUnsent(storage)])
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

/**
 * El `at` más reciente de lo que hay en el navegador. Al atar un perfil (importar o «No
 * importar») se apunta como `capturedAt`: lo que ya estaba se ofreció en el diálogo y solo sube
 * lo elegido, nunca lo demás por su cuenta al arrancar.
 */
export function localCapturedAt(storage: SyncStorage): number | undefined {
  const entries = toEntries(readProgress(storage))
  return entries.length > 0 ? Math.max(...entries.map((entry) => entry.at)) : undefined
}

/**
 * El sincronizador de la página: el `fetch` del navegador y todo guardado del progreso como
 * propio, porque las islas guardan por su envoltorio (`safeStorage`) pero acaba en este mismo
 * localStorage. Lo usan start.ts, signout.ts y el diálogo de importar.
 */
export function createPageSync(storage: SyncStorage): Sync {
  return createSync({
    storage,
    ownsWrite: () => true,
    fetch: (input, init) => window.fetch(input, init),
  })
}

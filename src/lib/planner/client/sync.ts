// Lo del planificador entre el navegador y la cuenta. Va aparte de la sincronización del progreso
// (src/lib/progress-sync/sync.ts) porque cada personaje tiene su propia clave en el navegador:
// cambiar de personaje no la vacía, y se envía siempre a nombre del suyo. Usa la misma
// /api/progress, con el tipo `planner`.
import {
  readKey,
  readText,
  writeKey,
  type StorageLike,
  type StoredKey,
} from '@/lib/browser-storage/storage'
import { readCharacters } from '@/lib/checklists/progress/character'
import { chunkEntries } from '@/lib/progress-sync/entries'
import {
  PROGRESS_URL,
  pushEntries,
  retryAfterMs,
  type FetchLike,
} from '@/lib/progress-sync/transport'

import { PLANNER_KIND, type PlannerEntry } from '../entries'
import {
  mergeSaved,
  parseSaved,
  savedText,
  settle,
  unsentEntries,
  type PlannerSaved,
} from './saved'
import { plannerKey } from './state'

export type PlannerStorage = Pick<StorageLike, 'getItem' | 'setItem'>

/** Lo de un personaje, en su clave. */
const savedKey = (id: string): StoredKey<PlannerSaved> => ({
  name: plannerKey(id),
  parse: parseSaved,
  text: savedText,
})

export type PlannerSent =
  /** El servidor lo tiene todo. */
  | { status: 'ok' }
  /** Sin red, con el servidor caído o demasiadas peticiones: se reintenta. */
  | { status: 'retry'; afterMs?: number }
  /**
   * Ahora no se puede guardar y reintentar no lo arregla: la sesión caducó, el personaje es de solo
   * lectura o el servidor es de una versión anterior. Lo de este navegador se queda en él.
   */
  | { status: 'kept' }

/** Si el navegador guarda algo de ese personaje. */
const hasSaved = (storage: PlannerStorage, id: string): boolean =>
  readText(storage, plannerKey(id)) != null

/** Si el navegador apunta ese personaje entre los de la cuenta; cerrar sesión los borra. */
const isListed = (storage: PlannerStorage, id: string): boolean =>
  readCharacters(storage)?.list.some((character) => character.id === id) ?? false

/** Lo guardado de ese personaje; sin almacenamiento, como si no hubiera nada. */
export const readSaved = (storage: PlannerStorage, id: string): PlannerSaved =>
  readKey(storage, savedKey(id))

/** Si consta que el servidor tiene todo lo de ese personaje. Sin poder leerlo, no consta. */
export function isAllSent(storage: PlannerStorage, id: string): boolean {
  const text = readText(storage, plannerKey(id))
  return text !== undefined && parseSaved(text).unsent.length === 0
}

/** Guarda lo del personaje; `false` si el navegador no deja. */
export const writeSaved = (storage: PlannerStorage, id: string, saved: PlannerSaved): boolean =>
  writeKey(storage, savedKey(id), saved) === 'ok'

/** Envía lo que falta de ese personaje. Lo que el servidor confirma deja de estar pendiente. */
export async function pushPlanner(
  storage: PlannerStorage,
  id: string,
  fetcher: FetchLike,
  options: { keepalive?: boolean } = {},
): Promise<PlannerSent> {
  // Se lee otra vez en cada respuesta: mientras se enviaba pudo cambiar algo, aquí o en otra
  // pestaña. Si otra cerró la sesión y borró la clave, no se vuelve a crear.
  const done = (entries: readonly PlannerEntry[], serverNow: number) => {
    const now = readSaved(storage, id)
    if (now.unsent.length > 0) writeSaved(storage, id, settle(now, entries, serverNow))
  }
  let kept = false
  const queue = chunkEntries(unsentEntries(readSaved(storage, id)))
  for (let entries = queue.shift(); entries; entries = queue.shift()) {
    const result = await pushEntries(entries, fetcher, { ...options, profile: id })
    if (result.status === 'rejected') {
      const bad = new Set(result.indexes)
      const rest = entries.filter((_, index) => !bad.has(index))
      if (rest.length === 0) {
        // No admite nada: puede ser un servidor de antes, que no conoce el tipo. Se queda pendiente
        // para cuando lo conozca.
        kept = true
        continue
      }
      // Lo que el servidor señaló nunca se admitirá: deja de estar pendiente (aquí se queda como
      // está) y lo demás se envía otra vez.
      const refused = entries.filter((_, index) => bad.has(index))
      done(refused, Infinity)
      queue.unshift(rest)
      continue
    }
    if (result.status === 'retry') return { status: 'retry' }
    if (result.status === 'rate-limited') return { status: 'retry', afterMs: result.retryAfterMs }
    if (result.status !== 'ok') return { status: 'kept' }
    done(entries, result.now)
  }
  return { status: kept ? 'kept' : 'ok' }
}

/** Trae lo de la cuenta y lo junta con lo del navegador. `changed` si aquí hay algo nuevo. */
export async function pullPlanner(
  storage: PlannerStorage,
  id: string,
  fetcher: FetchLike,
): Promise<PlannerSent & { changed?: true }> {
  const had = hasSaved(storage, id)
  let entries: unknown
  try {
    const query = new URLSearchParams({ profile: id, kind: PLANNER_KIND })
    const response = await fetcher(`${PROGRESS_URL}?${query}`, {
      credentials: 'same-origin',
      cache: 'no-store',
    })
    if (response.status === 429) return { status: 'retry', afterMs: retryAfterMs(response) }
    if (response.status >= 500 || response.status === 408) return { status: 'retry' }
    if (!response.ok) return { status: 'kept' }
    entries = ((await response.json()) as { entries?: unknown }).entries
  } catch {
    return { status: 'retry' }
  }
  if (!Array.isArray(entries)) return { status: 'retry' }
  // Se cerró la sesión mientras tanto: lo de la cuenta no vuelve a este navegador. Se nota en que su
  // clave ya no está o, si aún no tenía ninguna, en que ya no se apuntan sus personajes.
  if ((had && !hasSaved(storage, id)) || !isListed(storage, id)) return { status: 'ok' }
  const saved = readSaved(storage, id)
  const merged = mergeSaved(saved, entries)
  if (merged === saved || !writeSaved(storage, id, merged)) return { status: 'ok' }
  return { status: 'ok', changed: true }
}

/** Cuántas veces se repite el envío si algo cambió mientras se enviaba. */
const MAX_ROUNDS = 3

/** Envía lo pendiente de varios personajes, uno detrás de otro. `false` si algo hay que reintentarlo. */
export async function pushPlanners(
  storage: PlannerStorage,
  ids: Iterable<string>,
  fetcher: FetchLike,
): Promise<boolean> {
  let done = true
  for (const id of new Set(ids)) {
    let sent = await pushPlanner(storage, id, fetcher)
    for (let round = 1; round < MAX_ROUNDS; round += 1) {
      if (sent.status !== 'ok' || readSaved(storage, id).unsent.length === 0) break
      sent = await pushPlanner(storage, id, fetcher)
    }
    if (sent.status === 'retry') done = false
  }
  return done
}

const PUSH_DELAY_MS = 1500
const MAX_BACKOFF_MS = 60_000

export interface PlannerSync {
  /** El personaje que se ve ahora: trae lo suyo y envía lo pendiente. `null`, ninguno. */
  follow(id: string | null): void
  /** Algo cambió: se envía en un momento. */
  touched(): void
  stop(): void
}

/**
 * La sincronización de la página del planificador: al llegar, al volver a la pestaña y al recuperar
 * la red trae y envía; con cada cambio, envía. `onChange` cuando lo traído cambió algo de aquí.
 */
export function createPlannerSync(deps: {
  storage: PlannerStorage
  fetch: FetchLike
  onChange: () => void
}): PlannerSync {
  const { storage, fetch: fetcher, onChange } = deps
  let id: string | null = null
  let timer: ReturnType<typeof setTimeout> | undefined
  let failures = 0
  let stopped = false

  const later = (run: () => void, ms: number) => {
    clearTimeout(timer)
    if (!stopped) timer = setTimeout(run, ms)
  }
  /** Tras un intento: si hay que repetir, con espera creciente. */
  const settled = (result: PlannerSent, again: () => void) => {
    if (result.status !== 'retry') {
      failures = 0
      return
    }
    failures += 1
    later(again, result.afterMs ?? Math.min(MAX_BACKOFF_MS, PUSH_DELAY_MS * 2 ** failures))
  }

  const push = async (options?: { keepalive?: boolean }) => {
    const mine = id
    clearTimeout(timer)
    if (mine === null) return
    const result = await pushPlanner(storage, mine, fetcher, options)
    if (mine === id) settled(result, () => void push())
  }
  const sync = async () => {
    const mine = id
    clearTimeout(timer)
    if (mine === null) return
    const result = await pullPlanner(storage, mine, fetcher)
    if (stopped || mine !== id) return
    if (result.changed) onChange()
    if (result.status === 'ok') await push()
    else settled(result, () => void sync())
  }

  const onVisibility = () =>
    void (document.visibilityState === 'hidden' ? push({ keepalive: true }) : sync())
  const onHide = () => void push({ keepalive: true })
  const onOnline = () => void sync()
  document.addEventListener('visibilitychange', onVisibility)
  window.addEventListener('pagehide', onHide)
  window.addEventListener('online', onOnline)

  return {
    follow(next) {
      if (next === id) return
      // Lo del que se deja sale ya; lo del nuevo se trae.
      if (id !== null) void pushPlanner(storage, id, fetcher)
      id = next
      failures = 0
      void sync()
    },
    touched() {
      later(() => void push(), PUSH_DELAY_MS)
    },
    stop() {
      void push({ keepalive: true })
      stopped = true
      clearTimeout(timer)
      document.removeEventListener('visibilitychange', onVisibility)
      window.removeEventListener('pagehide', onHide)
      window.removeEventListener('online', onOnline)
    },
  }
}

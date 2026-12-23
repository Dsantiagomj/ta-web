// La importación del primer inicio de sesión (PROG-6; AGENTS.md, Members and progress). Qué hay en
// este navegador (`ta-web:progress` y las claves de silvestre-checklist), cómo se agrupa para
// enseñarlo y cómo se sube. Nada se escribe aquí hasta confirmar: `findLocal` solo lee y
// `groupRows` solo agrupa. Subir es meter lo elegido en la cola de sync.ts y esperar a que el
// servidor lo confirme; lo antiguo del navegador solo se borra después de esa confirmación.
import type { ChecklistIslandData } from '@/lib/checklists/page'
import { POSTER_PROGRESS_URL } from '@/lib/checklists/poster-progress-url'
import type { PosterProgressModel } from '@/lib/checklists/poster-progress'
import { legacySource } from '@/lib/checklists/progress/legacy-keys'
import {
  ownedParts,
  readProgress,
  type Progress,
  type ProgressStorage,
} from '@/lib/checklists/progress/store'

import { slotKey, toEntries, type SyncEntry } from './entries'
import { enqueue, readQueue, readState, writeState, type SyncStorage } from './queue'
import { localCapturedAt, type Sync } from './sync'

export interface Findings {
  /** El progreso de este navegador, con lo antiguo ya pasado si se pudo (solo en memoria). */
  progress: Progress
  /** Lo que se subiría: una entrada por clave, borrados incluidos. */
  entries: SyncEntry[]
  /** Las checklists antiguas con claves aún sin pasar al progreso nuevo. */
  legacy: string[]
  /** Si hay algo que ofrecer: marcas, o claves antiguas pendientes. */
  found: boolean
}

type Reader = ProgressStorage & { removeItem?(key: string): void }

/** Las claves de localStorage; sin acceso, ninguna. */
export function storageKeys(): string[] {
  try {
    return Object.keys(window.localStorage)
  } catch {
    return []
  }
}

/**
 * De qué checklists antiguas son las claves de una (puede ser de más de una). `legacySource`
 * decide según cuál sea «la de esta página»; sin página, se prueba cada prefijo como si lo fuera,
 * así que se reconoce lo mismo que la migración de las páginas. Lo que otra página sacaría solo
 * de ahí (`<id>:quests`, sus misiones y objetos) no cuenta: lo completo es la propia.
 */
function sourcesOf(key: string): string[] {
  const own = [null, key.split(':')[0], key.split('_')[1] ?? null]
  return [...new Set(own.flatMap((candidate) => legacySource(key, candidate) ?? []))].filter(
    (source) => !source.endsWith(':quests'),
  )
}

/** Las checklists antiguas con claves sin migrar. */
export function pendingLegacySources(keys: string[], migrated: Record<string, number>): string[] {
  return [
    ...new Set(keys.flatMap((key) => sourcesOf(key).filter((source) => !migrated[source]))),
  ].sort()
}

/**
 * Lo que hay en este navegador para importar. Solo lee. Con los datos de una checklist (`island`,
 * lo que recibe su isla), lo antiguo pasa por `migrateLegacy` en memoria y se ofrece ya
 * convertido; sin ellos, queda como pendiente de pasar al abrir su checklist.
 */
export async function findLocal(
  storage: Reader,
  options: {
    keys?: string[]
    island?: ChecklistIslandData
    now?: number
  } = {},
): Promise<Findings> {
  const keys = options.keys ?? storageKeys()
  let progress = readProgress(storage)
  let legacy = pendingLegacySources(keys, progress.migrated)
  if (legacy.length > 0 && options.island) {
    const { migrateLegacy } = await import('@/lib/checklists/progress/legacy')
    progress = migrateLegacy(progress, {
      keys,
      read: (key) => storage.getItem(key),
      data: options.island,
      now: options.now ?? Date.now(),
    })
    legacy = pendingLegacySources(keys, progress.migrated)
  }
  const entries = toEntries(progress)
  return {
    progress,
    entries,
    legacy,
    found: entries.some((entry) => entry.removed !== true) || legacy.length > 0,
  }
}

/** Una fila del diálogo: una checklist con su porcentaje y lo suyo. */
export interface ImportRow {
  id: string
  label: string
  /** El porcentaje de la checklist; sin él (no llegó su motor), la fila no enseña barra. */
  pct?: number
  /** El huevo del Dofus de la checklist; sin él, el diálogo enseña la inicial. */
  egg?: string
  entries: SyncEntry[]
}

/**
 * «nebuloso» → «Nebuloso», «rush-de-todos» → «Rush de todos». Solo si el modelo llega sin el
 * nombre de su checklist (UX-14).
 */
export function slugLabel(slug: string): string {
  const text = slug.replace(/-/g, ' ')
  return text.charAt(0).toUpperCase() + text.slice(1)
}

/** Lo de este navegador que es de una checklist (una misión puede serlo de varias). */
export function entriesOfModel(entries: SyncEntry[], model: PosterProgressModel): SyncEntry[] {
  if (model.kind === 'souls') {
    const souls = new Set(model.souls.map(String))
    return entries.filter((entry) => entry.kind === 'soul' && souls.has(entry.key))
  }
  const stepIds = new Set(model.steps.map(([stepId]) => stepId))
  const quests = new Set(model.steps.flatMap(([, list]) => list.map(([quest]) => String(quest))))
  return entries.filter((entry) => {
    switch (entry.kind) {
      case 'quest':
        return quests.has(entry.key)
      case 'step':
        return stepIds.has(entry.key)
      case 'prereq':
        return entry.key.startsWith(`${model.id}:`)
      case 'owned': {
        const step = ownedParts(entry.key)[1]
        return step !== undefined && stepIds.has(step)
      }
      default:
        return false
    }
  })
}

/**
 * Las filas del diálogo: una por checklist con progreso y, aparte, lo que no es de ninguna. Sin
 * los datos de las checklists (sin red), una sola fila con todo y sin barra.
 */
export function groupRows(
  progress: Progress,
  entries: SyncEntry[],
  models: PosterProgressModel[],
  pctOf: (progress: Progress, model: PosterProgressModel) => number,
  labels: { all: string; other: string },
): ImportRow[] {
  if (entries.length === 0) return []
  if (models.length === 0) return [{ id: 'todo', label: labels.all, entries }]
  const claimed = new Set<string>()
  const rows: ImportRow[] = []
  for (const model of models) {
    const own = entriesOfModel(entries, model)
    if (own.length === 0) continue
    const pct = Math.round(pctOf(progress, model))
    // Una checklist con solo borrados (nada marcado) no se ofrece.
    if (pct <= 0 && own.every((entry) => entry.removed === true)) continue
    for (const entry of own) claimed.add(slotKey(entry))
    rows.push({
      id: model.slug,
      label: model.name ?? slugLabel(model.slug),
      pct,
      ...(model.egg && { egg: model.egg }),
      entries: own,
    })
  }
  const rest = entries.filter((entry) => !claimed.has(slotKey(entry)))
  if (rest.length > 0) rows.push({ id: 'otras', label: labels.other, entries: rest })
  return rows
}

/** Lo que piden las checklists para calcular el porcentaje; sin red, nada. */
export async function loadModels(fetcher: typeof fetch = fetch): Promise<PosterProgressModel[]> {
  try {
    const response = await fetcher(POSTER_PROGRESS_URL)
    return response.ok ? ((await response.json()) as PosterProgressModel[]) : []
  } catch {
    return []
  }
}

/** Las entradas de las filas elegidas, sin repetir las que dos checklists comparten. */
export function selectedEntries(rows: ImportRow[], ids: string[]): SyncEntry[] {
  const chosen = new Map<string, SyncEntry>()
  for (const row of rows) {
    if (!ids.includes(row.id)) continue
    for (const entry of row.entries) chosen.set(slotKey(entry), entry)
  }
  return [...chosen.values()]
}

/**
 * Confirma la importación: apunta el perfil, mete lo elegido en la cola y arranca la
 * sincronización. Aún no ha subido nada: eso lo hace `finishImport`, que se puede repetir.
 * `false` si no cabe en el navegador: no cambia nada, y se puede repetir también.
 */
export function beginImport(
  storage: SyncStorage,
  profile: string | undefined,
  entries: SyncEntry[],
  sync: Sync,
  leftOut = false,
  importId?: string,
): boolean {
  const before = readState(storage)
  // El perfil se apunta al confirmar: lo elegido ya está en la cola y, aunque se cierre la
  // pestaña antes de subirse, la sincronización de la próxima página lo envía.
  const capturedAt = localCapturedAt(storage)
  // `leftOut`: se dejó algo sin elegir; no se sube, pero cerrar sesión lo preguntará antes de borrarlo.
  // `importTarget`: lo antiguo de este navegador solo pasa a este personaje (UX-01).
  const written = writeState(storage, {
    v: 1,
    ...(profile && { profile, importTarget: profile }),
    ...(capturedAt && { capturedAt }),
    ...(leftOut && { leftOut: true as const }),
    // UX-02: lo de la cola va a esa importación, que se puede deshacer desde /cuenta/personaje.
    ...(importId && { importId }),
  })
  if (!written) return false
  if (!enqueue(storage, entries)) {
    writeState(storage, before)
    return false
  }
  sync.start()
  return true
}

export type ImportResult = 'ok' | 'failed' | 'session'

/**
 * Espera a que el servidor confirme todo lo de la cola. Solo entonces borra de este navegador
 * las claves antiguas que ya pasaron al progreso nuevo; `ta-web:progress` se queda, es lo mismo
 * que ya tiene la cuenta. Con un fallo no borra nada.
 */
export async function finishImport(
  storage: SyncStorage & Reader,
  sync: Sync,
  keys: string[] = storageKeys(),
): Promise<ImportResult> {
  const result = await sync.flush({ wait: true })
  if (result === 'stopped') return 'session'
  if (result !== 'ok' || readQueue(storage).length > 0) return 'failed'
  clearImportedLegacy(storage, keys)
  return 'ok'
}

/** Borra las claves antiguas de una checklist ya migrada (su fuente está en `migrated`). */
export function clearImportedLegacy(storage: Reader, keys: string[]): void {
  const { migrated } = readProgress(storage)
  for (const key of keys) {
    // Solo si todo lo que esa clave aporta ya pasó: con una parte aún pendiente, se queda.
    const sources = sourcesOf(key)
    if (sources.length === 0 || !sources.every((source) => migrated[source])) continue
    try {
      storage.removeItem?.(key)
    } catch {
      // Sin acceso a localStorage no hay nada que borrar.
    }
  }
}

/** Que se quedó a medias: la confirmación escrita pero sin subir; se retoma al cargar otra página. */
export const importPending = (storage: SyncStorage): boolean => readState(storage).pending === true

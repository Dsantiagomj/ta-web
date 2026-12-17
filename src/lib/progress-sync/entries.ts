// El progreso del navegador como las entradas que habla /api/progress (PROG-5): una por clave,
// con su tipo, su hora y, si se desmarcó, `removed`. Este módulo solo traduce de una forma a otra;
// la mezcla es siempre `mergeProgress` (../checklists/progress/merge.ts) y las claves válidas las
// decide el servidor. No importa nada de `src/lib/members` (esa carpeta es solo de servidor).
import {
  GONE_KINDS,
  isSoulCount,
  emptyGone,
  emptyProgress,
  ownEntry,
  putEntry,
  type GoneKind,
  type Progress,
  type QuestEntry,
} from '@/lib/checklists/progress/store'

export type EntryKind = 'quest' | 'step' | 'prereq' | 'owned' | 'soul'

/** Una entrada de /api/progress. `value` va en misiones y pasos marcados y en las almas con contador (`{ n }`, de 2 en adelante). */
export interface SyncEntry {
  kind: EntryKind
  key: string
  at: number
  value?: unknown
  removed?: boolean
}

const KIND_OF: Record<GoneKind, EntryKind> = {
  quests: 'quest',
  steps: 'step',
  prereqs: 'prereq',
  owned: 'owned',
  souls: 'soul',
}
const MAP_OF = Object.fromEntries(
  Object.entries(KIND_OF).map(([map, kind]) => [kind, map]),
) as Record<EntryKind, GoneKind>

export const ENTRY_KINDS = Object.values(KIND_OF)

/** La clave de una entrada en la cola y en las comparaciones: tipo y clave. */
export const slotKey = (entry: Pick<SyncEntry, 'kind' | 'key'>) => `${entry.kind}\u0000${entry.key}`

const isObject = (value: unknown): value is Record<string, unknown> =>
  Boolean(value) && typeof value === 'object' && !Array.isArray(value)

/** Si lo que llega (la cola guardada, la respuesta del servidor) tiene la forma de una entrada. */
export function isEntry(value: unknown): value is SyncEntry {
  if (!isObject(value)) return false
  const { kind, key, at, removed } = value
  return (
    typeof kind === 'string' &&
    (ENTRY_KINDS as string[]).includes(kind) &&
    typeof key === 'string' &&
    key.length > 0 &&
    typeof at === 'number' &&
    Number.isSafeInteger(at) &&
    at >= 0 &&
    (removed === undefined || typeof removed === 'boolean')
  )
}

/**
 * Todo el progreso como entradas, una por clave. Si una clave está marcada y a la vez tiene marca
 * de borrado, vale la más reciente (la marcada en un empate), como en `mergeProgress`.
 */
export function toEntries(progress: Progress): SyncEntry[] {
  const out: SyncEntry[] = []
  for (const map of GONE_KINDS) {
    const kind = KIND_OF[map]
    const live = progress[map] as Record<string, unknown>
    const gone = progress.gone?.[map] ?? {}
    for (const [key, entry] of Object.entries(live)) {
      const at = typeof entry === 'number' ? entry : (entry as { at: number }).at
      if ((ownEntry(gone, key) ?? -1) > at) continue
      if (kind === 'quest') {
        const { o, by } = entry as QuestEntry
        out.push({ kind, key, at, value: by ? { o, by } : { o } })
      } else if (kind === 'step') {
        const { done, auto } = entry as { done: boolean; auto?: true }
        out.push({ kind, key, at, value: auto ? { done, auto } : { done } })
      } else if (kind === 'soul' && ownEntry(progress.soulCounts, key) !== undefined) {
        out.push({ kind, key, at, value: { n: ownEntry(progress.soulCounts, key) } })
      } else {
        out.push({ kind, key, at })
      }
    }
    for (const [key, at] of Object.entries(gone)) {
      const entry = ownEntry(live, key)
      const liveAt = typeof entry === 'number' ? entry : (entry as { at: number } | undefined)?.at
      if (liveAt !== undefined && liveAt >= at) continue
      out.push({ kind, key, at, removed: true })
    }
  }
  return out
}

/** Las entradas como un progreso, para pasarlas por `mergeProgress`. Las que no valen, fuera. */
export function fromEntries(entries: unknown[]): Progress {
  const p = emptyProgress()
  for (const raw of entries) {
    if (!isEntry(raw)) continue
    const { kind, key, at, value, removed } = raw
    const map = MAP_OF[kind]
    if (removed === true) {
      p.gone ??= emptyGone()
      putEntry(p.gone[map], key, at)
    } else if (kind === 'quest') {
      const { o, by } = isObject(value) ? (value as Partial<QuestEntry>) : {}
      if (o !== 'done' && !(typeof o === 'number' && o >= 0)) continue
      putEntry(p.quests, key, { o, ...(by && { by }), at } as QuestEntry)
    } else if (kind === 'step') {
      const { done, auto } = isObject(value) ? value : {}
      if (typeof done !== 'boolean') continue
      putEntry(p.steps, key, { done, at, ...(auto === true && { auto: true as const }) })
    } else {
      putEntry(p[map] as Record<string, number>, key, at)
      const n = kind === 'soul' && isObject(value) ? value.n : undefined
      if (isSoulCount(n)) putEntry((p.soulCounts ??= {}), key, n)
    }
  }
  return p
}

/** Las entradas de `after` que no están igual en `before`: lo que cambió entre dos copias. */
export function changedEntries(before: Progress, after: Progress): SyncEntry[] {
  const seen = new Map(toEntries(before).map((entry) => [slotKey(entry), JSON.stringify(entry)]))
  return toEntries(after).filter((entry) => seen.get(slotKey(entry)) !== JSON.stringify(entry))
}

/** Parte las entradas en peticiones que caben en el límite del servidor (entradas y bytes). */
export function chunkEntries(
  entries: SyncEntry[],
  maxEntries = 500,
  maxBytes = 56 * 1024,
): SyncEntry[][] {
  const chunks: SyncEntry[][] = []
  let current: SyncEntry[] = []
  let bytes = 0
  for (const entry of entries) {
    const size = JSON.stringify(entry).length + 1
    if (current.length > 0 && (current.length >= maxEntries || bytes + size > maxBytes)) {
      chunks.push(current)
      current = []
      bytes = 0
    }
    current.push(entry)
    bytes += size
  }
  if (current.length > 0) chunks.push(current)
  return chunks
}

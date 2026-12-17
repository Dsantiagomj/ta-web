// La mezcla de dos copias del progreso (la del navegador y otra más antigua o más nueva): por cada
// clave gana lo más reciente (`at`), sea una entrada marcada o una marca de borrado (`gone`, en
// ./store.ts). Así una clave desmarcada en la copia nueva no vuelve a salir marcada por la antigua.
// En un empate gana lo marcado (los cambios que el motor apunta solo, como los pasos `auto`, caen
// en la misma hora que su borrado) y, entre dos marcadas, la de texto mayor, para que el orden de
// las copias no cambie el resultado. El servidor usa esta misma mezcla, tras
// `clampFutureTimes`.
import { GONE_KINDS, ownEntry as own, putEntry as put, type GoneKind, type Progress } from './store'

interface Candidate<T> {
  at: number
  entry?: T
}

/** El ganador de una clave entre las entradas marcadas y las marcas de borrado de las dos copias. */
function winner<T>(candidates: Candidate<T>[]): Candidate<T> {
  return candidates.reduce((best, next) => {
    if (next.at !== best.at) return next.at > best.at ? next : best
    if (next.entry === undefined || best.entry === undefined) {
      return next.entry === undefined ? best : next
    }
    return JSON.stringify(next.entry) > JSON.stringify(best.entry) ? next : best
  })
}

function mergeKind<T>(
  kind: GoneKind,
  a: Progress,
  b: Progress,
  at: (entry: T) => number,
): { live: Record<string, T>; gone: Record<string, number> } {
  const live: Record<string, T> = {}
  const gone: Record<string, number> = {}
  const mapOf = (p: Progress) => p[kind] as unknown as Record<string, T>
  const keys = new Set([
    ...Object.keys(a[kind]),
    ...Object.keys(b[kind]),
    ...Object.keys(a.gone?.[kind] ?? {}),
    ...Object.keys(b.gone?.[kind] ?? {}),
  ])
  for (const key of keys) {
    const candidates: Candidate<T>[] = []
    for (const p of [a, b]) {
      const entry = own(mapOf(p), key)
      if (entry !== undefined) candidates.push({ at: at(entry), entry })
      const removed = own(p.gone?.[kind], key)
      if (removed !== undefined) candidates.push({ at: removed })
    }
    const won = winner(candidates)
    if (won.entry !== undefined) put(live, key, won.entry)
    else put(gone, key, won.at)
  }
  return { live, gone }
}

/**
 * Los contadores de las almas que quedan marcadas: viajan con la copia cuya hora ganó (sin
 * contador, una). Si las dos copias ganan a la vez (misma hora), el mayor, para que el orden de
 * las copias no cambie el resultado. Una alma con borrado ganando no tiene contador.
 */
function mergeSoulCounts(a: Progress, b: Progress, live: Record<string, number>) {
  const counts: Record<string, number> = {}
  for (const [id, at] of Object.entries(live)) {
    const wins = [a, b].filter((p) => own(p.souls, id) === at)
    const n = Math.max(...wins.map((p) => own(p.soulCounts, id) ?? 1))
    if (n >= 2) put(counts, id, n)
  }
  return counts
}

const time = (entry: { at: number }) => entry.at
const self = (entry: number) => entry

/** Las dos copias en una: por clave, lo más reciente. No cambia ninguna de las dos. */
export function mergeProgress(a: Progress, b: Progress): Progress {
  const quests = mergeKind<Progress['quests'][string]>('quests', a, b, time)
  const steps = mergeKind<Progress['steps'][string]>('steps', a, b, time)
  const prereqs = mergeKind<number>('prereqs', a, b, self)
  const owned = mergeKind<number>('owned', a, b, self)
  const souls = mergeKind<number>('souls', a, b, self)
  const soulCounts = mergeSoulCounts(a, b, souls.live)
  const gone = {
    quests: quests.gone,
    steps: steps.gone,
    prereqs: prereqs.gone,
    owned: owned.gone,
    souls: souls.gone,
  }
  // Lo migrado solo se suma: la hora más reciente de cada checklist antigua.
  const migrated: Record<string, number> = { ...a.migrated }
  for (const [source, at] of Object.entries(b.migrated)) {
    put(migrated, source, Math.max(at, own(migrated, source) ?? at))
  }
  return {
    v: 1,
    quests: quests.live,
    steps: steps.live,
    prereqs: prereqs.live,
    owned: owned.live,
    souls: souls.live,
    ...(Object.keys(soulCounts).length > 0 && { soulCounts }),
    migrated,
    ...(GONE_KINDS.some((kind) => Object.keys(gone[kind]).length > 0) && { gone }),
  }
}

/** Cuánto puede adelantarse el reloj de un navegador antes de que el servidor lo corrija. */
export const MAX_CLOCK_SKEW_MS = 5 * 60_000

/**
 * La copia con las horas de más de `MAX_CLOCK_SKEW_MS` en el futuro traídas a `now`, marcas de
 * borrado incluidas. El servidor la aplica a lo que recibe antes de mezclarlo: un reloj
 * adelantado no puede dejar una clave ganando todas las mezclas siguientes. No cambia la copia.
 */
export function clampFutureTimes(progress: Progress, now: number): Progress {
  const limit = now + MAX_CLOCK_SKEW_MS
  const clampTime = (at: number) => (at > limit ? now : at)
  const times = (map: Record<string, number>) => {
    const out: Record<string, number> = {}
    for (const [key, at] of Object.entries(map)) put(out, key, clampTime(at))
    return out
  }
  const entries = <T extends { at: number }>(map: Record<string, T>) => {
    const out: Record<string, T> = {}
    for (const [key, entry] of Object.entries(map)) {
      put(out, key, entry.at > limit ? { ...entry, at: now } : entry)
    }
    return out
  }
  const { gone } = progress
  return {
    v: 1,
    quests: entries(progress.quests),
    steps: entries(progress.steps),
    prereqs: times(progress.prereqs),
    owned: times(progress.owned),
    souls: times(progress.souls),
    ...(progress.soulCounts && { soulCounts: { ...progress.soulCounts } }),
    migrated: times(progress.migrated),
    ...(gone && {
      gone: {
        quests: times(gone.quests),
        steps: times(gone.steps),
        prereqs: times(gone.prereqs),
        owned: times(gone.owned),
        souls: times(gone.souls),
      },
    }),
  }
}

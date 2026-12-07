// La mezcla de dos copias del progreso (la del navegador y otra más antigua o más nueva): por cada
// clave gana lo más reciente (`at`), sea una entrada marcada o una marca de borrado (`gone`, en
// ./store.ts). Así una clave desmarcada en la copia nueva no vuelve a salir marcada por la antigua.
// En un empate gana lo marcado (los cambios que el motor apunta solo, como los pasos `auto`, caen
// en la misma hora que su borrado) y, entre dos marcadas, la de texto mayor, para que el orden de
// las copias no cambie el resultado.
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

const time = (entry: { at: number }) => entry.at
const self = (entry: number) => entry

/** Las dos copias en una: por clave, lo más reciente. No cambia ninguna de las dos. */
export function mergeProgress(a: Progress, b: Progress): Progress {
  const quests = mergeKind<Progress['quests'][string]>('quests', a, b, time)
  const steps = mergeKind<Progress['steps'][string]>('steps', a, b, time)
  const prereqs = mergeKind<number>('prereqs', a, b, self)
  const owned = mergeKind<number>('owned', a, b, self)
  const souls = mergeKind<number>('souls', a, b, self)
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
    migrated,
    ...(GONE_KINDS.some((kind) => Object.keys(gone[kind]).length > 0) && { gone }),
  }
}

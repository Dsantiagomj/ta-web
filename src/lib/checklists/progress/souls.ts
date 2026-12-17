// El progreso de una checklist de almas (el Ocre): las almas que se tienen, en `souls` de
// ta-web:progress, por el ID de DofusDB de su monstruo. Compartidas con cualquier otra checklist
// de almas. Funciones puras sobre el progreso guardado (./store.ts); lo prueba tests/unit.
import type { SoulsIslandData } from '../souls'
import { forget, putEntry, SOUL_COUNT_MAX, type Progress } from './store'

/** La clave antigua del Ocre en silvestre-checklist: la lista de almas marcadas. */
const COSECHA_DONE = 'cosecha:done'
const COSECHA = 'cosecha'

export function setSoul(p: Progress, id: number, on: boolean, now: number): Progress {
  const souls = { ...p.souls }
  const next = { ...p, souls }
  if (on) souls[id] = now
  else {
    const was = Object.hasOwn(souls, id)
    delete souls[id]
    withoutCounts(next, [String(id)])
    if (was) forget(next, 'souls', [String(id)], now)
  }
  return next
}

/** Quita de `p` los contadores de `ids`, sin dejar `soulCounts` vacío. Cambia `p`, una copia. */
function withoutCounts(p: Progress, ids: string[]): void {
  if (!p.soulCounts) return
  const rest = Object.fromEntries(Object.entries(p.soulCounts).filter(([id]) => !ids.includes(id)))
  if (Object.keys(rest).length > 0) p.soulCounts = rest
  else delete p.soulCounts
}

/** Cuántas se tienen de esta alma: 0 sin marcar, 1 marcada sin contador, o su contador. */
export function soulCount(p: Progress, id: number): number {
  if (!Object.hasOwn(p.souls, id)) return 0
  return (p.soulCounts && Object.hasOwn(p.soulCounts, id) ? p.soulCounts[id] : undefined) ?? 1
}

/**
 * Pone cuántas se tienen de una alma: 0 o menos es desmarcarla; 1, marcada sin contador; 2 o más,
 * marcada con su contador (hasta `SOUL_COUNT_MAX`). Cada cambio renueva la hora de `souls[id]`,
 * que es la que decide al mezclar y la que lleva el contador.
 */
export function setSoulCount(p: Progress, id: number, n: number, now: number): Progress {
  const count = Math.min(SOUL_COUNT_MAX, Math.trunc(n))
  if (!(count >= 1)) return setSoul(p, id, false, now)
  const next = setSoul(p, id, true, now)
  withoutCounts(next, [String(id)])
  if (count >= 2) next.soulCounts = putEntry({ ...next.soulCounts }, String(id), count)
  return next
}

/** Cuántas almas de esta checklist se tienen. */
export const soulsDone = (p: Progress, data: SoulsIslandData) =>
  data.souls.filter((id) => p.souls[id] !== undefined).length

/** El porcentaje, con un decimal: 100 solo con todas y 0 solo sin ninguna. */
export function soulsPct(p: Progress, data: SoulsIslandData): number {
  const done = soulsDone(p, data)
  if (!done || !data.souls.length) return 0
  if (done === data.souls.length) return 100
  return Math.min(99.9, Math.max(0.1, Math.round((done / data.souls.length) * 1000) / 10))
}

/** Quita las almas de esta checklist, apuntadas como borradas en `now`; las de otras se quedan. */
export function resetSouls(p: Progress, data: SoulsIslandData, now: number): Progress {
  const mine = new Set(data.souls.map(String))
  const next = {
    ...p,
    souls: Object.fromEntries(Object.entries(p.souls).filter(([id]) => !mine.has(id))),
  }
  withoutCounts(next, [...mine])
  forget(
    next,
    'souls',
    Object.keys(p.souls).filter((id) => mine.has(id)),
    now,
  )
  return next
}

export interface SoulsLegacyInput {
  keys: string[]
  read: (key: string) => string | null
  now: number
}

/** Las almas marcadas de «cosecha:done» (parseDone de src/tools/cosecha/souls.js). */
function parseDone(raw: string | null): number[] {
  try {
    const list = JSON.parse(raw ?? 'null')
    return Array.isArray(list)
      ? list.filter((id): id is number => Number.isInteger(id) && id > 0)
      : []
  } catch {
    return []
  }
}

/**
 * Trae una vez lo marcado en el Ocre de silvestre-checklist: suma, nunca quita, y no toca la
 * clave antigua. Guarda todas las almas, también las de un monstruo que la checklist aún no
 * tiene: no vuelve a correr, y lo que se cuenta lo filtra soulsDone. Sin nada que traer
 * devuelve lo mismo.
 */
export function migrateSouls(p: Progress, input: SoulsLegacyInput): Progress {
  if (p.migrated[COSECHA] || !input.keys.includes(COSECHA_DONE)) return p
  const souls = { ...p.souls }
  for (const id of parseDone(input.read(COSECHA_DONE))) souls[id] ??= input.now
  return { ...p, souls, migrated: { ...p.migrated, [COSECHA]: input.now } }
}

// El progreso de una checklist de almas (el Ocre): las almas que se tienen, en `souls` de
// ta-web:progress, por el ID de DofusDB de su monstruo. Compartidas con cualquier otra checklist
// de almas. Funciones puras sobre el progreso guardado (./store.ts); lo prueba tests/unit.
import type { SoulsIslandData } from '../souls'
import { forget, type Progress } from './store'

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
    if (was) forget(next, 'souls', [String(id)], now)
  }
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

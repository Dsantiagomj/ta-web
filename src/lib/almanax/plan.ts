// La lista de ofrendas de Premium: qué días, para cuántos personajes y cuánto hace falta de cada
// objeto. Código puro.
import { isDay } from './calendar'
import { shiftDay } from './day'
import type { AlmanaxDay } from './types'

/** Los días que se cuentan desde hoy: la lista avanza sola cada día. */
export const PLAN_RANGES = { today: 1, week: 7, month: 30 } as const
export type PlanRange = keyof typeof PLAN_RANGES

/** Cuántas ofrendas de cada día: una, una por personaje de un servidor o las que se escriban. */
export const PLAN_MODES = ['one', 'server', 'free'] as const
export type PlanMode = (typeof PLAN_MODES)[number]

export interface AlmanaxPlan {
  /** Los días que se cuentan desde hoy, o los elegidos uno a uno. */
  days: PlanRange | readonly string[]
  mode: PlanMode
  /** El servidor elegido; `null` si no se ha elegido. */
  server: string | null
  /** Las ofrendas de cada día con `free`. */
  count: number
}

export const DEFAULT_PLAN: AlmanaxPlan = { days: 'week', mode: 'one', server: null, count: 1 }

export const MAX_COUNT = 999
export const clampCount = (count: number) => Math.min(Math.max(Math.trunc(count), 1), MAX_COUNT)

const isRange = (value: unknown): value is PlanRange =>
  typeof value === 'string' && Object.hasOwn(PLAN_RANGES, value)

/** Lo guardado, valor a valor: lo que no se reconoce vuelve a lo de siempre. */
export function planOf(raw: unknown): AlmanaxPlan {
  const { days, mode, server, count } = (raw ?? {}) as Partial<Record<keyof AlmanaxPlan, unknown>>
  return {
    days: Array.isArray(days)
      ? days.filter((day) => typeof day === 'string' && isDay(day))
      : isRange(days)
        ? days
        : DEFAULT_PLAN.days,
    mode: PLAN_MODES.find((one) => one === mode) ?? DEFAULT_PLAN.mode,
    server: typeof server === 'string' ? server : null,
    count: typeof count === 'number' && count >= 1 ? clampCount(count) : DEFAULT_PLAN.count,
  }
}

/** Los días de la lista, en orden: sin los que ya pasaron ni los que aún no se saben. */
export function planDates({ days }: AlmanaxPlan, today: string, last: string): string[] {
  const dates =
    typeof days === 'string'
      ? Array.from({ length: PLAN_RANGES[days] }, (_, index) => shiftDay(today, index))
      : [...new Set(days)].sort()
  return dates.filter((date) => date >= today && date <= last)
}

/** Pone o quita un día. Con «7 días» o parecido, se queda con esos como elegidos uno a uno. */
export function toggleDay(dates: readonly string[], date: string): string[] {
  return dates.includes(date) ? dates.filter((one) => one !== date) : [...dates, date].sort()
}

/** Un objeto de la lista. */
export interface Offering {
  item: string
  icon: AlmanaxDay['icon']
  total: number
  /** Los días que lo piden. */
  dates: string[]
}

/** Lo que piden esos días, sumado por objeto y en el orden en que hace falta. */
export function offeringsOf(days: readonly AlmanaxDay[], times: number): Offering[] {
  const items = new Map<string, Offering>()
  for (const { date, item, icon, quantity } of days) {
    const seen = items.get(item) ?? { item, icon, total: 0, dates: [] }
    seen.total += quantity * times
    seen.dates.push(date)
    items.set(item, seen)
  }
  return [...items.values()]
}

/** Un servidor con personajes de la cuenta. */
export interface ServerTeam {
  name: string
  characters: number
}

/** Los servidores de los personajes, primero el del predeterminado. */
export function teamsOf(
  characters: readonly { server: string | null; isDefault: boolean }[],
): ServerTeam[] {
  const teams = new Map<string, number>()
  const ordered = [...characters].sort((a, b) => Number(b.isDefault) - Number(a.isDefault))
  for (const { server } of ordered) {
    if (server) teams.set(server, (teams.get(server) ?? 0) + 1)
  }
  return [...teams].map(([name, characters]) => ({ name, characters }))
}

/** El servidor de la lista: el elegido mientras tenga personajes; si no, el primero. */
export const teamOf = (teams: readonly ServerTeam[], server: string | null) =>
  teams.find(({ name }) => name === server) ?? teams[0]

/** Las ofrendas de cada día. Sin personajes con servidor se cuenta uno. */
export function timesOf({ mode, server, count }: AlmanaxPlan, teams: readonly ServerTeam[]) {
  if (mode === 'free') return count
  return mode === 'server' ? (teamOf(teams, server)?.characters ?? 1) : 1
}

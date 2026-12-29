import { monthOf, shiftDay, weekday } from './day'

/** Las semanas que enseña el mes en curso, desde la de hoy. */
const WEEKS_AHEAD = 5

/** El mes `count` meses después (o antes). */
export function shiftMonth(month: string, count: number): string {
  const [year, number] = month.split('-').map(Number) as [number, number]
  return new Date(Date.UTC(year, number - 1 + count, 1)).toISOString().slice(0, 7)
}

export interface CalendarMonth {
  /** Las casillas vacías de la primera semana. */
  blanks: number
  dates: string[]
}

/** Hasta qué día llega el mes en curso: lo que necesita la página al cargar. */
export const currentMonthEnd = (today: string): string =>
  shiftDay(today, WEEKS_AHEAD * 7 - 1 - weekday(today))

/**
 * Los días de un mes. El que está en curso empieza en la semana de hoy y sigue hasta completar
 * cinco, para no enseñar semanas que ya pasaron.
 */
export function calendarMonth(month: string, today: string): CalendarMonth {
  const current = month === monthOf(today)
  const first = current ? shiftDay(today, -weekday(today)) : `${month}-01`
  const last = current ? currentMonthEnd(today) : shiftDay(`${shiftMonth(month, 1)}-01`, -1)
  const dates: string[] = []
  for (let date = first; date <= last; date = shiftDay(date, 1)) dates.push(date)
  return { blanks: current ? 0 : weekday(first), dates }
}

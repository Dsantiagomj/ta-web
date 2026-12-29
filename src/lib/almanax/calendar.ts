// Los meses del calendario. Aparte de day.ts: el navegador los pide con el calendario.
import { label, monthOf, noon, shiftDay } from './day'

const DATE = /^\d{4}-\d\d-\d\d$/
/** Si es un día que existe, escrito como los nuestros. */
export const isDay = (value: string): boolean =>
  DATE.test(value) && !Number.isNaN(noon(value)) && shiftDay(value, 0) === value

/** El día de la semana, de lunes (0) a domingo (6). */
export const weekday = (date: string): number => (new Date(noon(date)).getUTCDay() + 6) % 7

const shortMonthOf = label({ month: 'short' })
/** «1 ene». */
export const dayAndMonth = (date: string) => `${Number(date.slice(8))} ${shortMonthOf(date)}`
const longMonth = label({ month: 'long' })
/** «enero de 2027», y «diciembre y enero de 2027» si empieza en un mes y acaba en otro. */
export function monthName(from: string, to: string = from): string {
  const end = `${longMonth(to)} de ${to.slice(0, 4)}`
  return monthOf(from) === monthOf(to) ? end : `${longMonth(from)} y ${end}`
}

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

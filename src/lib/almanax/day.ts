// El día del Almanax: empieza a medianoche en París, nunca en la hora de quien mira. Los días van
// como `2027-01-08` y los meses como `2027-01`, que se ordenan y se comparan como texto. Código
// puro: lo usan el servidor y el navegador.

const PARIS = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Europe/Paris',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
})
const HOUR = 3_600_000
const DAY = 24 * HOUR

const noon = (date: string) => Date.parse(`${date}T12:00:00Z`)

/** El día del Almanax en un instante. */
export const almanaxDay = (now: number): string => PARIS.format(now)

/** El mismo día `count` días después (o antes). */
export const shiftDay = (date: string, count: number): string =>
  new Date(noon(date) + count * DAY).toISOString().slice(0, 10)

/** Cuántos días hay de `from` a `to`. */
export const daysBetween = (from: string, to: string): number =>
  Math.round((noon(to) - noon(from)) / DAY)

/** El instante en que empieza un día: París va una hora por delante de UTC, o dos en verano. */
export function dayStart(date: string): number {
  const midnight = Date.parse(`${date}T00:00:00Z`)
  const summer = midnight - 2 * HOUR
  return almanaxDay(summer) === date ? summer : midnight - HOUR
}

/** El instante en que empieza el día siguiente. */
export const nextDayStart = (now: number): number => dayStart(shiftDay(almanaxDay(now), 1))

/** Los segundos que faltan para el día siguiente, al menos uno. */
export const secondsToNextDay = (now: number): number => Math.ceil((nextDayStart(now) - now) / 1000)

/** El mes de un día. */
export const monthOf = (date: string): string => date.slice(0, 7)

/** El día de la semana, de lunes (0) a domingo (6). */
export const weekday = (date: string): number => (new Date(noon(date)).getUTCDay() + 6) % 7

const MONTH = /^\d{4}-(?:0[1-9]|1[0-2])$/
export const isMonth = (value: string): boolean => MONTH.test(value)

const DATE = /^\d{4}-\d\d-\d\d$/
/** Si es un día que existe, escrito como los nuestros. */
export const isDay = (value: string): boolean =>
  DATE.test(value) && !Number.isNaN(noon(value)) && shiftDay(value, 0) === value

const label = (options: Intl.DateTimeFormatOptions) => {
  const format = new Intl.DateTimeFormat('es', { ...options, timeZone: 'UTC' })
  return (date: string) => format.format(noon(date)).replace(',', '')
}
/** «lunes 28 de diciembre». */
export const longDate = label({ weekday: 'long', day: 'numeric', month: 'long' })
/** «lun 28 dic». */
export const shortDate = label({ weekday: 'short', day: 'numeric', month: 'short' })
const shortMonthOf = label({ month: 'short' })
/** «1 ene». */
export const dayAndMonth = (date: string) => `${Number(date.slice(8))} ${shortMonthOf(date)}`
const longMonth = label({ month: 'long' })
/** «enero de 2027», y «diciembre y enero de 2027» si empieza en un mes y acaba en otro. */
export function monthName(from: string, to: string = from): string {
  const end = `${longMonth(to)} de ${to.slice(0, 4)}`
  return monthOf(from) === monthOf(to) ? end : `${longMonth(from)} y ${end}`
}

export const capital = (text: string) => text.charAt(0).toUpperCase() + text.slice(1)

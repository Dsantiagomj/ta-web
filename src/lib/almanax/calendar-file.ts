// Los días encontrados como archivo iCalendar (RFC 5545), que abren Google, Apple y Outlook.
// Código puro.
import { formatCoordinates } from '@/lib/guides/coordinates'

import { dayStart, shiftDay } from './day'
import { SANCTUARY } from './sanctuary'
import type { AlmanaxDay } from './types'

const LINE_BYTES = 75
const encoder = new TextEncoder()

const stamp = (instant: number) => new Date(instant).toISOString().replace(/[-:]|\.\d{3}/g, '')
const escape = (text: string) => text.replace(/[\\;,]/g, '\\$&').replace(/\r?\n/g, '\\n')

/** Parte una línea larga; las que siguen empiezan con un espacio. Cuenta bytes, no letras. */
function foldLine(line: string): string {
  let folded = ''
  let bytes = 0
  for (const letter of line) {
    const size = encoder.encode(letter).length
    if (bytes + size > LINE_BYTES) {
      folded += '\r\n '
      bytes = 1
    }
    folded += letter
    bytes += size
  }
  return folded
}

/** Cada día va de medianoche a medianoche en París y deja libre la agenda. */
const event = ({ date, type, bonus, quantity, item }: AlmanaxDay, now: number) => [
  'BEGIN:VEVENT',
  `UID:almanax-${date}@torrentearcano.com`,
  `DTSTAMP:${stamp(now)}`,
  `DTSTART:${stamp(dayStart(date))}`,
  `DTEND:${stamp(dayStart(shiftDay(date, 1)))}`,
  `SUMMARY:${escape(`Almanax: ${type}`)}`,
  `DESCRIPTION:${escape(`${bonus}\nOfrenda: ${quantity} × ${item}, en ${formatCoordinates(SANCTUARY)}.`)}`,
  'TRANSP:TRANSPARENT',
  'END:VEVENT',
]

export const calendarFile = (days: AlmanaxDay[], now: number): string =>
  [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Torrente Arcano//Almanax//ES',
    ...days.flatMap((day) => event(day, now)),
    'END:VCALENDAR',
    '',
  ]
    .map(foldLine)
    .join('\r\n')

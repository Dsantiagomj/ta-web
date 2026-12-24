// Hace cuánto pasó algo, para las conversaciones del tablero y de los intercambios. Va aparte: los
// intercambios no bajan los demás textos del tablero.
const MINUTE = 60_000
const HOUR = 60 * MINUTE
const DAY = 24 * HOUR

const ago = {
  now: 'ahora',
  minutes: (n: number) => `hace ${n} min`,
  hours: (n: number) => `hace ${n} h`,
  yesterday: 'ayer',
  days: (n: number) => `hace ${n} días`,
} as const

/** «hace 12 min», y «ahora» por debajo del minuto o con el reloj adelantado. */
export function agoText(iso: string, now: number): string {
  const past = now - Date.parse(iso)
  if (!(past >= MINUTE)) return ago.now
  if (past < HOUR) return ago.minutes(Math.floor(past / MINUTE))
  if (past < DAY) return ago.hours(Math.floor(past / HOUR))
  const days = Math.floor(past / DAY)
  return days === 1 ? ago.yesterday : ago.days(days)
}

import { TORRE_TIME_ZONE } from '../content-date/time-zone'

const DAY = new Intl.DateTimeFormat('en-CA', {
  timeZone: TORRE_TIME_ZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
})

/** El día de los juegos, `2026-12-24`: cambia a medianoche en Madrid, como el del propio Dofus. */
export const gameDay = (now: Date) => DAY.format(now)

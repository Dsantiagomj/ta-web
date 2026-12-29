import { type CSSProperties, useEffect, useState } from 'react'

import { DayIcon } from '@/components/almanax/DayIcon'
import { almanaxStrings } from '@/components/almanax/strings'
import { useDays } from '@/components/almanax/use-days'
import {
  almanaxDay,
  capital,
  label,
  longDate,
  monthOf,
  nextDayStart,
  shiftDay,
} from '@/lib/almanax/day'
import { ALMANAX_PATH } from '@/lib/almanax/path'
import type { AlmanaxDay } from '@/lib/almanax/types'

import { almanaxSceneStrings as s } from './almanax-strings'

const NEXT = 4
const NONE = { today: '', days: [], last: null }
/** «jueves 31». */
const weekday = label({ weekday: 'long', day: 'numeric' })
const localTime = (instant: number) =>
  new Intl.DateTimeFormat('es', { hour: 'numeric', minute: '2-digit' }).format(instant)

const Offer = ({ day }: { day: AlmanaxDay }) => (
  <span className="sc-days__offer">
    <DayIcon day={day} />
    <b>{almanaxStrings.amount(day.quantity, day.item)}</b>
  </span>
)

/** La ofrenda de hoy y las de los días que siguen, en el día de París, que es el del juego. */
export function AlmanaxDays() {
  const [now] = useState(() => Date.now())
  const { get, stateOf, load } = useDays(NONE)
  const dates = Array.from({ length: NEXT + 1 }, (_, i) => shiftDay(almanaxDay(now), i))
  const months = [...new Set(dates.map(monthOf))]
  const [today, ...next] = dates.map(get)

  // Pide al servidor los meses de esos días, que casi siempre es uno.
  const wanted = months.join()
  useEffect(() => wanted.split(',').forEach(load), [wanted, load])

  if (!today) {
    if (!months.some((month) => stateOf(month) === 'failed'))
      return <p role="status">{s.loading}</p>
    return (
      <p role="status">
        {s.failed}{' '}
        <button type="button" onClick={() => months.forEach(load)}>
          {s.retry}
        </button>
      </p>
    )
  }
  return (
    <>
      <a className="sc-days__now" href={ALMANAX_PATH}>
        <small>{s.today(longDate(today.date))}</small>
        <Offer day={today} />
        <strong>{today.type}</strong>
        <span>{today.bonus}</span>
        <em>{s.change(localTime(nextDayStart(now)))}</em>
      </a>
      <ul role="list">
        {next.map(
          (day, i) =>
            day && (
              <li key={day.date} style={{ '--i': i + 1 } as CSSProperties}>
                <a href={ALMANAX_PATH}>
                  <small>{i === 0 ? almanaxStrings.tomorrow : capital(weekday(day.date))}</small>
                  <Offer day={day} />
                  <span>{day.type}</span>
                </a>
              </li>
            ),
        )}
      </ul>
    </>
  )
}

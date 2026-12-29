import type { CSSProperties } from 'react'

import { capital, shiftDay, shortDate } from '@/lib/almanax/day'
import type { AlmanaxDay } from '@/lib/almanax/types'

import { CopyButton } from './CopyButton'
import { DayIcon } from './DayIcon'
import { openDay } from './open-day'
import { almanaxStrings as s } from './strings'

/** Los siete días que siguen a hoy. */
export function NextDays({
  today,
  get,
}: {
  today: string
  get: (date: string) => AlmanaxDay | undefined
}) {
  const days = Array.from({ length: 7 }, (_, index) => get(shiftDay(today, index + 1)))
  if (!days.some(Boolean)) return null
  return (
    <section className="ax-sec ax-next" aria-labelledby="ax-next">
      <h2 id="ax-next">{s.next}</h2>
      <ol className="ax-days" role="list">
        {days.map(
          (day, index) =>
            day && (
              <li key={day.date} style={{ '--i': index } as CSSProperties}>
                <button type="button" onClick={() => openDay(day.date)}>
                  <span className="ax-days__date">
                    {index === 0 ? s.tomorrow : capital(shortDate(day.date))}
                  </span>
                  <DayIcon day={day} />
                  <b>{day.type}</b>
                  <span className="ax-days__item">{s.amount(day.quantity, day.item)}</span>
                </button>
                <CopyButton text={day.item} />
              </li>
            ),
        )}
      </ol>
    </section>
  )
}

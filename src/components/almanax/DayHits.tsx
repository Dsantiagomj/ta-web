import type { CSSProperties } from 'react'

import { capital, daysBetween, shortDate } from '@/lib/almanax/day'
import type { AlmanaxDay } from '@/lib/almanax/types'

import { DayIcon } from './DayIcon'
import { almanaxStrings } from './strings'

/** Los días que casan con una búsqueda: qué dan y cuánto falta. */
export const DayHits = ({
  today,
  days,
  onOpen,
}: {
  today: string
  days: AlmanaxDay[]
  onOpen: (date: string) => void
}) => (
  <ol className="ax-hits" role="list">
    {days.map((day, index) => (
      <li key={day.date} style={{ '--i': index % 9 } as CSSProperties}>
        <button type="button" onClick={() => onOpen(day.date)}>
          <DayIcon day={day} />
          <span className="ax-hits__text">
            <span className="ax-hits__when">
              <strong>{capital(almanaxStrings.day.away(daysBetween(today, day.date)))}</strong>{' '}
              {shortDate(day.date)}
            </span>
            <b>{day.type}</b>
            <span>{day.bonus}</span>
          </span>
        </button>
      </li>
    ))}
  </ol>
)

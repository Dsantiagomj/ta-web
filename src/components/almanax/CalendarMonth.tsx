import type { ReactNode } from 'react'

import { IconButton } from '@/components/ui/IconButton'
import { calendarMonth, dayAndMonth, monthName } from '@/lib/almanax/calendar'
import { capital, longDate, monthOf } from '@/lib/almanax/day'
import type { AlmanaxDay } from '@/lib/almanax/types'

import { CopyButton } from './CopyButton'
import { DayIcon } from './DayIcon'
import { BackIcon, ForwardIcon } from './icons'
import { calendarStrings as s } from './later-strings'
import { almanaxStrings, FINDER_ID } from './strings'

/**
 * Un mes del calendario, sin estado: el servidor pinta con él el mes en curso y el navegador lo
 * cambia por Calendar.tsx, que le pone los botones a andar.
 */
export function CalendarMonth({
  month,
  today,
  last,
  get,
  from = 0,
  loading = false,
  failed,
  onOpen,
  picked,
  onPick,
  onMove,
}: {
  month: string
  today: string
  last: string
  get: (date: string) => AlmanaxDay | undefined
  /** De qué lado entra: 1 si se pasó al siguiente, -1 al anterior. */
  from?: number
  loading?: boolean
  /** Lo que va en lugar de los días si el mes no llegó. */
  failed?: ReactNode
  onOpen?: (date: string) => void
  /** Los días de la lista de ofrendas; con `onPick`, cada casilla lleva su marca. */
  picked?: readonly string[]
  onPick?: (date: string) => void
  onMove?: (from: 1 | -1) => void
}) {
  const current = monthOf(today)
  const { blanks, dates } = calendarMonth(month, today)
  return (
    <section className="ax-sec" aria-labelledby="ax-calendar">
      <h2 id="ax-calendar">{s.title}</h2>
      <p className="ax-hint">{s.hint}</p>
      <a className="ax-below" href={`#${FINDER_ID}`}>
        {s.below}
      </a>
      <div className="ax-cal">
        <div className="ax-cal__head">
          <IconButton
            label={s.previous}
            icon={<BackIcon />}
            disabled={month <= current}
            onClick={onMove && (() => onMove(-1))}
          />
          <h3 aria-live="polite">{capital(monthName(dates[0]!, dates.at(-1)))}</h3>
          <IconButton
            label={s.next}
            icon={<ForwardIcon />}
            disabled={month >= monthOf(last)}
            onClick={onMove && (() => onMove(1))}
          />
        </div>
        <div className="ax-week" aria-hidden="true">
          {s.weekdays.map((name) => (
            <span key={name}>{name}</span>
          ))}
        </div>
        {failed ?? (
          <div className="ax-month" key={month} data-from={from || undefined} aria-busy={loading}>
            {Array.from({ length: blanks }, (_, index) => (
              <span key={index} />
            ))}
            {dates.map((date) => {
              const day = date >= today ? get(date) : undefined
              const first = date.endsWith('-01') && month === current
              const number = first ? dayAndMonth(date) : Number(date.slice(8))
              if (!day) {
                return (
                  <span
                    key={date}
                    className="ax-month__off"
                    data-loading={(loading && date >= today) || undefined}
                  >
                    {number}
                  </span>
                )
              }
              const inList = picked?.includes(date)
              return (
                <div key={date} className="ax-cell" data-picked={inList || undefined}>
                  <button
                    type="button"
                    className="ax-month__day"
                    aria-current={date === today ? 'date' : undefined}
                    aria-label={`${capital(longDate(date))}: ${day.type}. ${almanaxStrings.amount(day.quantity, day.item)}`}
                    onClick={onOpen && (() => onOpen(date))}
                  >
                    <span className="ax-month__n">{number}</span>
                    <DayIcon day={day} />
                    <span className="ax-month__type">{day.type}</span>
                  </button>
                  {onPick && (
                    <button
                      type="button"
                      className="ax-pick"
                      aria-pressed={inList}
                      aria-label={s.pick(longDate(date))}
                      onClick={() => onPick(date)}
                    />
                  )}
                  <CopyButton text={day.item} label={s.copy(day.item, longDate(date))} />
                </div>
              )
            })}
          </div>
        )}
      </div>
    </section>
  )
}

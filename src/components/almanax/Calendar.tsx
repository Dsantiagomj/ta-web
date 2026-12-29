import { useState } from 'react'

import { Button } from '@/components/ui/Button'
import { EmptyState } from '@/components/ui/EmptyState'
import { IconButton } from '@/components/ui/IconButton'
import { calendarMonth, shiftMonth } from '@/lib/almanax/calendar'
import { capital, dayAndMonth, longDate, monthName, monthOf } from '@/lib/almanax/day'

import { DayIcon } from './DayIcon'
import { BackIcon, ForwardIcon } from './icons'
import { almanaxStrings } from './strings'
import type { AlmanaxDays } from './use-days'

const s = almanaxStrings.calendar

/** El calendario, mes a mes. El mes en curso va con la página; los demás se piden al pasar. */
export function Calendar({
  today,
  last,
  days,
  onOpen,
}: {
  today: string
  last: string
  days: AlmanaxDays
  onOpen: (date: string) => void
}) {
  const current = monthOf(today)
  const [chosen, setChosen] = useState({ month: current, from: 0 })
  // Si el mes cambia con la página abierta, el elegido no se queda atrás.
  const month = chosen.month < current ? current : chosen.month
  const { blanks, dates } = calendarMonth(month, today)
  const state = month === current ? 'ready' : days.stateOf(month)

  const go = (from: 1 | -1) => {
    const to = shiftMonth(month, from)
    if (to !== current) days.load(to)
    setChosen({ month: to, from })
  }

  return (
    <section className="ax-sec" aria-labelledby="ax-calendar">
      <h2 id="ax-calendar">{s.title}</h2>
      <p className="ax-hint">{s.hint}</p>
      <div className="ax-cal">
        <div className="ax-cal__head">
          <IconButton
            label={s.previous}
            icon={<BackIcon />}
            disabled={month <= current}
            onClick={() => go(-1)}
          />
          <h3 aria-live="polite">{capital(monthName(dates[0]!, dates.at(-1)))}</h3>
          <IconButton
            label={s.next}
            icon={<ForwardIcon />}
            disabled={month >= monthOf(last)}
            onClick={() => go(1)}
          />
        </div>
        <div className="ax-week" aria-hidden="true">
          {s.weekdays.map((name) => (
            <span key={name}>{name}</span>
          ))}
        </div>
        {state === 'failed' ? (
          <EmptyState
            boxed
            title={s.failed}
            action={
              <Button variant="secondary" onClick={() => days.load(month)}>
                {s.retry}
              </Button>
            }
          />
        ) : (
          <div
            className="ax-month"
            key={month}
            data-from={chosen.from || undefined}
            aria-busy={state === 'loading'}
          >
            {Array.from({ length: blanks }, (_, index) => (
              <span key={index} />
            ))}
            {dates.map((date) => {
              const day = date >= today ? days.get(date) : undefined
              const first = date.endsWith('-01') && month === current
              const number = first ? dayAndMonth(date) : Number(date.slice(8))
              return day ? (
                <button
                  type="button"
                  key={date}
                  aria-current={date === today ? 'date' : undefined}
                  aria-label={`${capital(longDate(date))}: ${day.type}. ${almanaxStrings.amount(day.quantity, day.item)}`}
                  onClick={() => onOpen(date)}
                >
                  <span className="ax-month__n">{number}</span>
                  <DayIcon day={day} />
                  <span className="ax-month__type">{day.type}</span>
                </button>
              ) : (
                <span
                  key={date}
                  className="ax-month__off"
                  data-loading={(state === 'loading' && date >= today) || undefined}
                >
                  {number}
                </span>
              )
            })}
          </div>
        )}
      </div>
    </section>
  )
}

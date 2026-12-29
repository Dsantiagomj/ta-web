import { useState } from 'react'

import { Button } from '@/components/ui/Button'
import { EmptyState } from '@/components/ui/EmptyState'
import { shiftMonth } from '@/lib/almanax/calendar'
import { monthOf } from '@/lib/almanax/day'

import { CalendarMonth } from './CalendarMonth'
import { calendarStrings as s } from './later-strings'
import type { AlmanaxDays } from './use-days'

/** El calendario, mes a mes. El mes en curso va con la página; los demás se piden al pasar. */
export function Calendar({
  today,
  last,
  days,
  onOpen,
  picked,
  onPick,
}: {
  today: string
  last: string
  days: AlmanaxDays
  onOpen: (date: string) => void
  /** Los días de la lista de Premium, y cómo se ponen o se quitan. */
  picked?: readonly string[]
  onPick?: (date: string) => void
}) {
  const current = monthOf(today)
  const [chosen, setChosen] = useState({ month: current, from: 0 })
  // Si el mes cambia con la página abierta, el elegido no se queda atrás.
  const month = chosen.month < current ? current : chosen.month
  const state = month === current ? 'ready' : days.stateOf(month)

  const move = (from: 1 | -1) => {
    const to = shiftMonth(month, from)
    if (to !== current) days.load(to)
    setChosen({ month: to, from })
  }

  return (
    <CalendarMonth
      month={month}
      today={today}
      last={last}
      get={days.get}
      from={chosen.from}
      loading={state === 'loading'}
      failed={
        state === 'failed' ? (
          <EmptyState
            boxed
            title={s.failed}
            action={
              <Button variant="secondary" onClick={() => days.load(month)}>
                {s.retry}
              </Button>
            }
          />
        ) : undefined
      }
      onOpen={onOpen}
      picked={picked}
      onPick={onPick}
      onMove={move}
    />
  )
}

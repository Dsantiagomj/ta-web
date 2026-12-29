'use client'

import { useMemo, type ReactNode } from 'react'

import { shiftDay } from '@/lib/almanax/day'
import type { AlmanaxData } from '@/lib/almanax/types'

import { BonusFinder } from './BonusFinder'
import { MonthsSlot } from './MonthsSlot'
import { Today, type TodayParts } from './Today'
import { useToday } from './use-today'

/**
 * Lo de /almanax que depende del día: la página se guarda, y el reloj de quien mira la corrige. Lo
 * que no depende de él llega pintado del servidor (AlmanaxPage.tsx), sin JavaScript.
 */
export function AlmanaxView({
  data,
  parts,
  calendar,
}: {
  data: AlmanaxData
  parts: TodayParts
  /** El mes en curso y el sitio de la lista, hasta que llega el calendario que responde. */
  calendar: ReactNode
}) {
  const { days, last } = data
  const today = useToday(data)
  const byDate = useMemo(() => new Map(days.map((day) => [day.date, day])), [days])
  const ahead = last !== null && last > today

  return (
    <>
      <Today
        date={today}
        day={byDate.get(today)}
        next={byDate.get(shiftDay(today, 1))?.type}
        parts={parts}
        ahead={ahead}
      />
      {ahead && (
        <>
          <MonthsSlot data={data} today={today} last={last} still={calendar} />
          <BonusFinder today={today} />
        </>
      )}
    </>
  )
}

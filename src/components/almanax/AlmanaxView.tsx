'use client'

import { useMemo, type ReactNode } from 'react'

import { shiftDay } from '@/lib/almanax/day'
import type { BonusExample } from '@/lib/almanax/search'
import type { AlmanaxData } from '@/lib/almanax/types'

import { BonusFinder } from './BonusFinder'
import { MonthsSlot } from './MonthsSlot'
import { NextDays } from './NextDays'
import { openDay } from './open-day'
import { Today, type TodayParts } from './Today'
import { useToday } from './use-today'

/** Lo del buscador de bonus que ve quien no tiene Premium. */
export interface FinderParts {
  access: ReactNode
  invitation: ReactNode
  /** La búsqueda de ejemplo; `null` si ninguna sale en los días de la página. */
  example: BonusExample | null
}

/**
 * Lo de /almanax que depende del día: la página se guarda, y el reloj de quien mira la corrige. Lo
 * que no depende de él llega pintado del servidor (AlmanaxPage.tsx), sin JavaScript.
 */
export function AlmanaxView({
  data,
  parts,
  finder,
  calendar,
}: {
  data: AlmanaxData
  parts: TodayParts
  /** Sin él no sale el buscador de bonus. */
  finder: FinderParts | null
  /** El mes en curso, hasta que llega el calendario que responde. */
  calendar: ReactNode
}) {
  const { days, last } = data
  const today = useToday(data)
  const byDate = useMemo(() => new Map(days.map((day) => [day.date, day])), [days])
  const get = (date: string) => byDate.get(date)
  const ahead = last !== null && last > today

  return (
    <>
      <Today
        date={today}
        day={get(today)}
        next={get(shiftDay(today, 1))?.type}
        parts={parts}
        access={ahead && finder?.access}
      />
      <NextDays today={today} get={get} onOpen={openDay} />
      {ahead && finder && (
        <BonusFinder
          today={today}
          invitation={finder.invitation}
          example={finder.example}
          get={get}
          onOpen={openDay}
        />
      )}
      {ahead && <MonthsSlot data={data} today={today} last={last} still={calendar} />}
    </>
  )
}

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
import { usePremium } from './use-premium'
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
  const [premium, refused] = usePremium()
  const search = ahead && finder && (
    <BonusFinder
      key="search"
      premium={premium}
      today={today}
      invitation={finder.invitation}
      example={finder.example}
      get={get}
      onOpen={openDay}
      onRefused={refused}
    />
  )
  const months = ahead && (
    <MonthsSlot key="months" data={data} today={today} last={last} still={calendar} />
  )

  return (
    <>
      <Today
        date={today}
        day={get(today)}
        next={get(shiftDay(today, 1))?.type}
        parts={parts}
        access={ahead && finder?.access}
      />
      {/* Con Premium el calendario va primero y los próximos días no salen. Hasta que contesta
          /api/me lo coloca el CSS, con `html[data-premium]`. */}
      <div className={search ? 'ax-body' : undefined} data-premium={premium ?? undefined}>
        <NextDays today={today} get={get} onOpen={openDay} />
        {premium ? [months, search] : [search, months]}
      </div>
    </>
  )
}

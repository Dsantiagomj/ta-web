'use client'

import { useEffect, type ReactNode } from 'react'

import { monthOf, shiftDay } from '@/lib/almanax/day'
import type { AlmanaxData } from '@/lib/almanax/types'

import { Calendar } from './Calendar'
import { DayDialog } from './DayDialog'
import { NextDays } from './NextDays'
import { Today } from './Today'
import { useDays } from './use-days'
import { openDay, useOpenDay } from './use-open-day'
import { useToday } from './use-today'

/** Lo de /almanax que depende del día: la página se guarda, y el reloj de quien mira la corrige. */
export function AlmanaxView({
  data,
  children,
}: {
  data: AlmanaxData
  /** Lo que va entre los próximos días y el calendario. */
  children?: ReactNode
}) {
  const { last } = data
  const today = useToday(data)
  const days = useDays(data)
  const asked = useOpenDay()
  const date = asked && last && asked >= today && asked <= last ? asked : null
  const missing = date && !days.get(date) ? monthOf(date) : null

  // Pide al servidor el mes del día abierto, si no está.
  const { load } = days
  useEffect(() => {
    if (missing) load(missing)
  }, [missing, load])

  return (
    <>
      <Today date={today} day={days.get(today)} next={days.get(shiftDay(today, 1))?.type} />
      <NextDays today={today} get={days.get} onOpen={openDay} />
      {children}
      {last && last > today && (
        <>
          <Calendar today={today} last={last} days={days} onOpen={openDay} />
          <DayDialog
            date={date}
            today={today}
            last={last}
            days={days}
            onMove={openDay}
            onClose={() => openDay(null)}
          />
        </>
      )}
    </>
  )
}

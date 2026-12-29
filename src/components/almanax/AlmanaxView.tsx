'use client'

import { lazy, Suspense, useEffect, useState, type ReactNode } from 'react'

import { monthOf, shiftDay } from '@/lib/almanax/day'
import type { BonusExample } from '@/lib/almanax/search'
import type { AlmanaxData } from '@/lib/almanax/types'

import { BonusFinder } from './BonusFinder'
import { Calendar } from './Calendar'
import { NextDays } from './NextDays'
import { Today } from './Today'
import { useDays } from './use-days'
import { openDay, useOpenDay } from './use-open-day'
import { useToday } from './use-today'

// La ventana del día, en su archivo: hace falta al abrir uno.
const DayDialog = lazy(() => import('./DayDialog'))

/** Lo de /almanax que depende del día: la página se guarda, y el reloj de quien mira la corrige. */
export function AlmanaxView({
  data,
  art,
  invitation,
  example = null,
}: {
  data: AlmanaxData
  /** El fondo de la cabecera, del servidor. */
  art?: ReactNode
  /** La invitación al buscador de Premium; sin ella no sale ninguno de los dos. */
  invitation?: ReactNode
  /** Su búsqueda de ejemplo, para quien no tiene Premium. */
  example?: BonusExample | null
}) {
  const { last } = data
  const today = useToday(data)
  const days = useDays(data)
  const asked = useOpenDay()
  const date = asked && last && asked >= today && asked <= last ? asked : null
  const searchable = Boolean(invitation) && last !== null && last > today
  const missing = date && !days.get(date) ? monthOf(date) : null

  // Desde el primer día que se abre se queda puesta: al cerrarse, se va con su movimiento.
  const [dialog, setDialog] = useState(false)
  if (date && !dialog) setDialog(true)

  // Pide al servidor el mes del día abierto, si no está.
  const { load } = days
  useEffect(() => {
    if (missing) load(missing)
  }, [missing, load])

  return (
    <>
      <Today
        date={today}
        day={days.get(today)}
        next={days.get(shiftDay(today, 1))?.type}
        finder={searchable}
        art={art}
      />
      <NextDays today={today} get={days.get} onOpen={openDay} />
      {searchable && (
        <BonusFinder
          today={today}
          invitation={invitation}
          example={example}
          get={days.get}
          onOpen={openDay}
        />
      )}
      {last && last > today && (
        <>
          <Calendar today={today} last={last} days={days} onOpen={openDay} />
          {dialog && (
            <Suspense>
              <DayDialog
                date={date}
                today={today}
                last={last}
                days={days}
                onMove={openDay}
                onClose={() => openDay(null)}
              />
            </Suspense>
          )}
        </>
      )}
    </>
  )
}

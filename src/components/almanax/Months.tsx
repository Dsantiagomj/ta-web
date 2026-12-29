import { useEffect, useState, useSyncExternalStore } from 'react'

import { isDay } from '@/lib/almanax/calendar'
import { monthOf } from '@/lib/almanax/day'
import type { AlmanaxData } from '@/lib/almanax/types'

import { Calendar } from './Calendar'
import { DayDialog } from './DayDialog'
import { onOpenDay, openDay } from './open-day'
import { usePressAgain, type Pressed } from './press-again'
import { useDays } from './use-days'

export interface MonthsProps {
  data: AlmanaxData
  today: string
  last: string
}

/** El calendario y la ventana de un día, con los meses que se van pidiendo. */
export default function Months({ data, today, last, pressedRef }: MonthsProps & Pressed) {
  usePressAgain({ pressedRef })
  const days = useDays(data)
  const asked = useSyncExternalStore(onOpenDay, () => location.hash.slice(1))
  const date = isDay(asked) && asked >= today && asked <= last ? asked : null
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
      <Calendar today={today} last={last} days={days} onOpen={openDay} />
      {dialog && (
        <DayDialog
          date={date}
          today={today}
          last={last}
          days={days}
          onMove={openDay}
          onClose={() => openDay(null)}
        />
      )}
    </>
  )
}

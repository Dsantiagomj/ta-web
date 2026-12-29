import { useEffect, useState, useSyncExternalStore, type ReactNode } from 'react'

import { isDay } from '@/lib/almanax/calendar'
import { monthOf } from '@/lib/almanax/day'

import { DayDialog } from './DayDialog'
import { onOpenDay, openDay } from './open-day'
import type { AlmanaxDays } from './use-days'

/** La ventana del día de la dirección, y su mes si falta. */
export function DayWindow({
  today,
  last,
  days,
  action,
}: {
  today: string
  last: string
  days: AlmanaxDays
  /** Lo que se puede hacer con el día, debajo de lo que da. */
  action?: (date: string) => ReactNode
}) {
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
    dialog && (
      <DayDialog
        date={date}
        today={today}
        last={last}
        days={days}
        action={action}
        onMove={openDay}
        onClose={() => openDay(null)}
      />
    )
  )
}

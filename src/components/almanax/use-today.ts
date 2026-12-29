import { useSyncExternalStore } from 'react'

import { almanaxDay, nextDayStart } from '@/lib/almanax/day'
import type { AlmanaxData } from '@/lib/almanax/types'

/** Avisa cuando cambia el día en París y al volver a la pestaña: dormida, el reloj se retrasa. */
function onNewDay(changed: () => void): () => void {
  let timer: number
  const wait = () => {
    const now = Date.now()
    timer = window.setTimeout(
      () => {
        changed()
        wait()
      },
      nextDayStart(now) - now,
    )
  }
  wait()
  document.addEventListener('visibilitychange', changed)
  return () => {
    window.clearTimeout(timer)
    document.removeEventListener('visibilitychange', changed)
  }
}

/**
 * El día de hoy. La página se guarda y puede llegar una copia de ayer: se pinta con su día y el
 * reloj de quien mira la corrige. Con un reloj mal puesto, que no cae en los días que trae, vale
 * el de la página.
 */
export function useToday({ today, days }: AlmanaxData): string {
  const now = useSyncExternalStore(
    onNewDay,
    () => almanaxDay(Date.now()),
    () => today,
  )
  return days.some(({ date }) => date === now) ? now : today
}

const MINUTE = 60_000

function onTick(changed: () => void): () => void {
  const timer = window.setInterval(changed, MINUTE / 6)
  return () => window.clearInterval(timer)
}

/** El minuto en que estamos, en milisegundos; `null` en el servidor, que no sabe la hora de nadie. */
export const useMinute = (): number | null =>
  useSyncExternalStore(
    onTick,
    () => Math.floor(Date.now() / MINUTE) * MINUTE,
    () => null,
  )

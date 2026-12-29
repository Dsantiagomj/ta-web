import type { CSSProperties } from 'react'

import { nextDayStart } from '@/lib/almanax/day'

import { almanaxStrings } from './strings'
import { useMinute } from './use-today'

const s = almanaxStrings.clock
const DAY_MINUTES = 24 * 60
const localTime = (instant: number) =>
  new Intl.DateTimeFormat('es', { hour: 'numeric', minute: '2-digit' }).format(instant)

/** Cuánto queda del día, en la hora de quien mira, y qué viene después. */
export function Clock({ next }: { next?: string }) {
  const now = useMinute()
  if (now === null) return <p className="ax-clock">{s.paris}</p>
  const end = nextDayStart(now)
  const minutes = Math.round((end - now) / 60_000)
  return (
    <p className="ax-clock">
      <span className="ax-clock__bar" aria-hidden="true">
        <span style={{ '--gone': Math.max(0, 1 - minutes / DAY_MINUTES) } as CSSProperties} />
      </span>
      <span>
        {s.change(localTime(end))}
        <b>{s.left(Math.floor(minutes / 60), minutes % 60)}</b>.{next && s.next(next)}
      </span>
    </p>
  )
}

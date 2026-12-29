import type { AlmanaxData } from '@/lib/almanax/types'

import { Calendar } from './Calendar'
import { DayWindow } from './DayWindow'
import { openDay } from './open-day'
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
  return (
    <>
      <Calendar today={today} last={last} days={days} onOpen={openDay} />
      <DayWindow today={today} last={last} days={days} />
    </>
  )
}

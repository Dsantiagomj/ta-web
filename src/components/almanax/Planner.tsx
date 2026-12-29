import { useEffect, useState, type ComponentType } from 'react'

import '@/components/game/overlay/overlay.css'
import { Button } from '@/components/ui/Button'
import { toggleDay } from '@/lib/almanax/plan'
import type { AlmanaxData } from '@/lib/almanax/types'

import { Calendar } from './Calendar'
import { DayWindow } from './DayWindow'
import { openDay } from './open-day'
import { setPlan } from './plan-store'
import { plannerStrings as s } from './planner-strings'
import './planner.css'
import { usePressAgain, type Pressed } from './press-again'
import { ShoppingList } from './ShoppingList'
import { useDays } from './use-days'
import { usePremium } from './use-premium'
import { useShoppingList, type ShoppingList as List } from './use-shopping-list'

export interface PlannerProps {
  data: AlmanaxData
  today: string
  last: string
}

/** El calendario, cuyos días se suman en la lista de ofrendas, y la ventana de un día. */
export default function Planner({ data, today, last, pressedRef }: PlannerProps & Pressed) {
  usePressAgain({ pressedRef })
  const days = useDays(data)
  const list = useShoppingList(days, today, last)
  const premium = usePremium()
  const [Overlay, setOverlay] = useState<ComponentType<{ list: List }> | null>(null)
  // «Encima del juego», solo con Premium: los demás no bajan su código. Si no llega, no sale.
  useEffect(() => {
    if (!premium) return
    import('./ListOverlay').then(
      (loaded) => setOverlay(() => loaded.default),
      () => {},
    )
  }, [premium])
  const { dates } = list
  const toggle = (date: string) => setPlan({ days: toggleDay(dates, date) })
  return (
    <>
      <Calendar
        today={today}
        last={last}
        days={days}
        onOpen={openDay}
        picked={dates}
        onPick={toggle}
      />
      <ShoppingList list={list} open={premium && Overlay && <Overlay list={list} />} />
      <DayWindow
        today={today}
        last={last}
        days={days}
        action={(date) => (
          <Button variant="secondary" onClick={() => toggle(date)}>
            {dates.includes(date) ? s.remove : s.add}
          </Button>
        )}
      />
    </>
  )
}

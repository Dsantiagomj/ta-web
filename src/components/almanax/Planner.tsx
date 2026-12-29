import { createPortal } from 'react-dom'

import '@/components/game/overlay/overlay.css'
import { OpenButton, useOverlayWindow } from '@/components/game/overlay/use-overlay-window'
import { Button } from '@/components/ui/Button'
import { toggleDay } from '@/lib/almanax/plan'
import { onDemand } from '@/lib/site/on-demand'

import { Calendar } from './Calendar'
import { DayWindow } from './DayWindow'
import type { MonthsProps } from './Months'
import { openDay } from './open-day'
import { setPlan } from './plan-store'
import { plannerStrings as s } from './planner-strings'
import './planner.css'
import { usePressAgain, type Pressed } from './press-again'
import { ShoppingList } from './ShoppingList'
import { useDays } from './use-days'
import { useShoppingList } from './use-shopping-list'

/** Lo de dentro de la ventana, que baja al acercarse a su botón. */
const content = onDemand(() => import('./AlmanaxWindow'))

/** El calendario de Premium: sus días se suman en la lista de ofrendas, que va también encima del juego. */
export default function Planner({ data, today, last, pressedRef }: MonthsProps & Pressed) {
  usePressAgain({ pressedRef })
  const days = useDays(data)
  const list = useShoppingList(days, today, last)
  const { opened, inside, blocked, open } = useOverlayWindow(s.window, content)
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
      <ShoppingList
        list={list}
        open={
          <OpenButton
            open={Boolean(opened)}
            blocked={blocked}
            label={s.openLabel}
            onNear={content.prepare}
            onOpen={() => void open()}
          />
        }
      />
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
      {opened &&
        inside &&
        createPortal(
          <inside.AlmanaxWindow win={opened.win} kind={opened.kind} list={list} />,
          opened.win.document.body,
        )}
    </>
  )
}

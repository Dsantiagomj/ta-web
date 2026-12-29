/* eslint-disable @next/next/no-img-element -- iconos del juego de public/, con tamaño fijo */
import { useState, type ReactNode } from 'react'

import { Button } from '@/components/ui/Button'
import { Dialog } from '@/components/ui/Dialog'
import { IconButton } from '@/components/ui/IconButton'
import { bonusIcon } from '@/lib/almanax/bonus-icons'
import { capital, daysBetween, longDate, monthOf, shiftDay } from '@/lib/almanax/day'

import { DayIcon } from './DayIcon'
import { BackIcon, CloseIcon, ForwardIcon } from './icons'
import { calendarStrings, dayStrings as s } from './later-strings'
import { OfferName } from './OfferName'
import { almanaxStrings } from './strings'
import type { AlmanaxDays } from './use-days'

/** Un día: su ofrenda y lo que da, y el paso al anterior y al siguiente. */
export function DayDialog({
  date,
  today,
  last,
  days,
  action,
  onMove,
  onClose,
}: {
  /** El día abierto; `null` si no hay ninguno. */
  date: string | null
  today: string
  last: string
  days: AlmanaxDays
  /** Lo que se puede hacer con el día, debajo de lo que da. */
  action: (date: string) => ReactNode
  onMove: (date: string) => void
  onClose: () => void
}) {
  const [from, setFrom] = useState(0)
  // Al cerrar, el último día sigue pintado mientras la caja se va.
  const [shown, setShown] = useState(date)
  if (date && date !== shown) setShown(date)

  const move = (step: 1 | -1) => {
    if (!shown) return
    setFrom(step)
    onMove(shiftDay(shown, step))
  }

  let body: ReactNode = null
  const day = shown ? days.get(shown) : undefined
  if (day) {
    body = (
      <>
        <div className="ax-day__offer">
          <DayIcon day={day} />
          <p>
            <span>{s.offering}</span>
            <OfferName day={day} />
            <small>{s.kamas(day.kamas)}</small>
          </p>
        </div>
        <div className="ax-day__bonus">
          <img src={bonusIcon(day.group)} width={24} height={24} alt="" />
          <div>
            <h2>{day.type}</h2>
            <p>{day.bonus}</p>
          </div>
        </div>
        {action(day.date)}
      </>
    )
  } else if (shown) {
    const month = monthOf(shown)
    const state = days.stateOf(month)
    if (state === 'failed') {
      body = (
        <div className="ax-day__failed">
          <p>{s.failed}</p>
          <Button variant="secondary" onClick={() => days.load(month)}>
            {calendarStrings.retry}
          </Button>
        </div>
      )
    } else if (state === 'ready') {
      body = (
        <div className="ax-day__failed">
          <p>{s.missing}</p>
        </div>
      )
    }
  }

  return (
    <Dialog
      open={date !== null}
      onClose={() => {
        setFrom(0)
        onClose()
      }}
      titleId="ax-day"
      className="ax-day"
    >
      {shown && (
        <div className="dlg__in">
          <div className="ax-day__head">
            <IconButton
              label={s.previous}
              icon={<BackIcon />}
              disabled={shown <= today}
              onClick={() => move(-1)}
            />
            <p id="ax-day" aria-live="polite">
              <b>{capital(longDate(shown))}</b> {almanaxStrings.away(daysBetween(today, shown))}
            </p>
            <IconButton
              label={s.next}
              icon={<ForwardIcon />}
              disabled={shown >= last}
              onClick={() => move(1)}
            />
            <IconButton
              label={s.close}
              icon={<CloseIcon />}
              className="ax-day__close"
              onClick={(event) => event.currentTarget.closest('dialog')?.close()}
            />
          </div>
          <div className="ax-day__body" key={shown} data-from={from || undefined}>
            {body}
          </div>
        </div>
      )}
    </Dialog>
  )
}

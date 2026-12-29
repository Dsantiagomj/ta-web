import type { ReactNode } from 'react'

import { SearchIcon } from '@/components/site/icons'
import { writeClipboard } from '@/components/ui/clipboard'
import { capital, longDate } from '@/lib/almanax/day'
import { SANCTUARY } from '@/lib/almanax/sanctuary'
import type { AlmanaxDay } from '@/lib/almanax/types'
import { formatCoordinates, travelCommand } from '@/lib/guides/coordinates'

import { FINDER_ID } from './BonusFinder'
import { Clock } from './Clock'
import { DayIcon } from './DayIcon'
import { finderStrings } from './finder-strings'
import { almanaxStrings as s } from './strings'

const PLACE = formatCoordinates(SANCTUARY)
const TRAVEL = travelCommand(SANCTUARY)

/** Copia dentro del clic, y el aviso llega después con su archivo: es lo que más pesaba aquí. */
async function copyPlace(): Promise<void> {
  const ok = await writeClipboard(TRAVEL)
  const { showToast } = await import('@/components/ui/toast')
  showToast(ok ? s.copy.copied(TRAVEL) : s.copy.failed(TRAVEL))
}

/** La cabecera: el bonus y la ofrenda de hoy, delante del santuario y de Ontoral Zo. */
export function Today({
  date,
  day,
  next,
  finder,
  art,
}: {
  date: string
  day: AlmanaxDay | undefined
  /** El bonus de mañana. */
  next?: string
  /** Si está el buscador de bonus: la cabecera lleva a él sin bajar la página. */
  finder?: boolean
  art?: ReactNode
}) {
  return (
    <section className="ax-today" aria-labelledby="ax-title">
      {art}
      <div className="ax-today__in">
        <h1 id="ax-title">{s.title}</h1>
        <p className="ax-today__date">{capital(longDate(date))}</p>
        {day ? (
          <>
            <h2 className="ax-today__type">{day.type}</h2>
            <p className="ax-today__bonus">{day.bonus}</p>
            <div className="ax-offer">
              <DayIcon day={day} priority />
              <p>
                <span>{s.offering}</span>
                <b>{s.amount(day.quantity, day.item)}</b>
                <small>{s.reward(day.kamas)}</small>
              </p>
            </div>
            <p className="ax-today__where">
              {s.where}{' '}
              <button
                type="button"
                className="ax-place"
                aria-label={s.copy.label(PLACE, TRAVEL)}
                onClick={() => void copyPlace()}
              >
                {PLACE}
              </button>
            </p>
          </>
        ) : (
          <p className="ax-today__bonus">
            <b>{s.missing.title}</b> {s.missing.text}
          </p>
        )}
        <Clock next={next} />
        {finder && (
          <a className="ax-access" href={`#${FINDER_ID}`}>
            <SearchIcon />
            <span>{finderStrings.access}</span>
            <small>{finderStrings.premium}</small>
          </a>
        )}
      </div>
    </section>
  )
}

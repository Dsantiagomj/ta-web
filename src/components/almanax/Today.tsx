import type { ReactNode } from 'react'

import { capital, longDate } from '@/lib/almanax/day'
import type { AlmanaxDay } from '@/lib/almanax/types'

import { Clock } from './Clock'
import { DayIcon } from './DayIcon'
import { OfferName } from './OfferName'
import { almanaxStrings as s } from './strings'

/** Lo de la cabecera que no cambia con el día, del servidor (TodayParts.tsx y TodayArt.tsx). */
export interface TodayParts {
  /** El fondo. */
  art: ReactNode
  where: ReactNode
  missing: ReactNode
  /** El acceso al buscador de bonus. */
  access: ReactNode
}

/** La cabecera: el bonus y la ofrenda de hoy, delante del santuario y de Ontoral Zo. */
export function Today({
  date,
  day,
  next,
  parts,
  ahead,
}: {
  date: string
  day: AlmanaxDay | undefined
  /** El bonus de mañana. */
  next?: string
  parts: TodayParts
  /** Si se saben más días: sin ellos no hay buscador al que ir. */
  ahead: boolean
}) {
  return (
    <section className="ax-today" aria-labelledby="ax-title">
      {parts.art}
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
                <OfferName day={day} />
                <small>{s.reward(day.kamas)}</small>
              </p>
            </div>
            {parts.where}
          </>
        ) : (
          parts.missing
        )}
        <Clock next={next} />
        {ahead && parts.access}
      </div>
    </section>
  )
}

/* eslint-disable @next/next/no-img-element -- arte decorativo con tamaño fijo, sin el optimizador
   de Next (como la columna de arte de /entrar) */
import type { ReactNode } from 'react'

import { copyText } from '@/components/ui/copy-text'
import { capital, longDate } from '@/lib/almanax/day'
import type { AlmanaxDay } from '@/lib/almanax/types'
import { formatCoordinates, travelCommand } from '@/lib/guides/coordinates'

import zo from './art/ontoral-zo-445.webp'
import templeWide from './art/santuario-1600.webp'
import temple from './art/santuario-800.webp'
import { Clock } from './Clock'
import { DayIcon } from './DayIcon'
import { almanaxStrings as s } from './strings'

/** Dónde está Ontoral Zo, a quien se le da la ofrenda. */
const SANCTUARY = { x: -4, y: -24 }
const PLACE = formatCoordinates(SANCTUARY)
const TRAVEL = travelCommand(SANCTUARY)

/** La cabecera: el bonus y la ofrenda de hoy, delante del santuario y de Ontoral Zo. */
export function Today({
  date,
  day,
  next,
  children,
}: {
  date: string
  day: AlmanaxDay | undefined
  /** El bonus de mañana. */
  next?: string
  /** El acceso a Premium. */
  children?: ReactNode
}) {
  return (
    <section className="ax-today" aria-labelledby="ax-title">
      <div className="ax-today__land" aria-hidden="true">
        <img
          src={templeWide.src}
          srcSet={`${temple.src} 800w, ${templeWide.src} 1600w`}
          sizes="100vw"
          width={templeWide.width}
          height={templeWide.height}
          alt=""
          decoding="async"
        />
      </div>
      <img
        className="ax-today__zo"
        src={zo.src}
        width={zo.width}
        height={zo.height}
        alt=""
        aria-hidden="true"
        decoding="async"
      />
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
                onClick={() =>
                  void copyText(TRAVEL, {
                    copied: s.copy.copied(TRAVEL),
                    failed: s.copy.failed(TRAVEL),
                  })
                }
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
        {children}
      </div>
    </section>
  )
}

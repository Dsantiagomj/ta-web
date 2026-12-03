'use client'

import { useField } from '@payloadcms/ui'
import type { NumberFieldClientProps } from 'payload'
import { useId } from 'react'

import { checklistStrings } from '@/lib/checklists/strings'

const t = checklistStrings.panel.slider

type Props = Pick<NumberFieldClientProps, 'field' | 'path' | 'readOnly'> & {
  /** Lo que vale con el campo vacío: lo de siempre (checklists-index.css). */
  fallback: number
}

/**
 * Un porcentaje del encuadre del PNJ como deslizador. Guarda el mismo número que el campo de
 * Payload y respeta sus límites (min y max); vacío es «el de siempre», y se vuelve a él con el
 * botón. Mover el deslizador no guarda nada hasta soltarlo en un valor: el campo sigue vacío si
 * Torre no lo toca.
 */
export function NpcSlider({ field, path, readOnly, fallback }: Props) {
  const { value, setValue, disabled } = useField<number | null>({ path: path ?? field.name })
  const id = useId()
  const label = typeof field.label === 'string' ? field.label : field.name
  const description = typeof field.admin?.description === 'string' ? field.admin.description : ''
  const saved = typeof value === 'number' && Number.isFinite(value) ? value : null
  const locked = Boolean(readOnly || disabled)

  return (
    <div className="field-type ta-slider">
      <div className="ta-slider__head">
        <label className="field-label" htmlFor={id}>
          {label}
        </label>
        <output htmlFor={id}>{t.value(saved ?? fallback)}</output>
        {saved === null ? (
          <span className="ta-slider__usual">{t.usual}</span>
        ) : (
          <button
            type="button"
            className="btn btn--style-secondary btn--size-small"
            disabled={locked}
            onClick={() => setValue(null)}
          >
            {t.reset}
          </button>
        )}
      </div>
      <input
        id={id}
        type="range"
        className="ta-slider__range"
        min={field.min}
        max={field.max}
        step={1}
        value={saved ?? fallback}
        disabled={locked}
        onChange={(event) => setValue(Number(event.target.value))}
      />
      {description ? <p className="field-description">{description}</p> : null}
    </div>
  )
}

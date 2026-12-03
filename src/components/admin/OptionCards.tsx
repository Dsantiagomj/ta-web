'use client'

import { useField } from '@payloadcms/ui'

import { panelStrings } from '@/lib/admin/strings'

/** Lo que cuenta cada opción. `title` sustituye la etiqueta de la opción, `was` es su nombre viejo. */
export type OptionCard = { title?: string; help?: string; was?: string }

type Option = { value: string; label: string }

type FieldLike = {
  name: string
  label?: unknown
  type: string
  options?: readonly (string | { value: string; label?: unknown })[]
  admin?: { description?: unknown }
}

type Props = {
  field: FieldLike
  path?: string
  readOnly?: boolean
  /** Por valor de la opción; en una casilla, `true` y `false`. */
  cards: Record<string, OptionCard>
}

const text = (value: unknown, fallback = ''): string =>
  typeof value === 'string' ? value : fallback

function optionsOf(field: FieldLike, cards: Record<string, OptionCard>): Option[] {
  if (field.type === 'checkbox') {
    return ['true', 'false'].map((value) => ({ value, label: cards[value]?.title ?? value }))
  }
  return (field.options ?? []).map((option) =>
    typeof option === 'string'
      ? { value: option, label: option }
      : { value: option.value, label: text(option.label, option.value) },
  )
}

/**
 * Un select, radio o casilla como tarjetas que dicen qué hace cada opción (odd/tasks/
 * panel-escritura.md, S2): «Zonas · De la A a la Z, sola.». Guarda el mismo valor que el campo
 * de Payload; solo cambia cómo se elige.
 */
export function OptionCards({ field, path, readOnly, cards }: Props) {
  const { value, setValue, disabled } = useField<unknown>({ path: path ?? field.name })
  const label = text(field.label, field.name)
  const description = text(field.admin?.description)
  const isCheckbox = field.type === 'checkbox'
  const current = isCheckbox ? String(Boolean(value)) : value

  return (
    <div className="field-type ta-options">
      <span className="field-label">{label}</span>
      <div className="ta-options__list" role="group" aria-label={label}>
        {optionsOf(field, cards).map((option) => {
          const card = cards[option.value] ?? {}
          return (
            <button
              key={option.value}
              type="button"
              className="ta-options__card"
              aria-pressed={current === option.value}
              disabled={readOnly || disabled}
              onClick={() => setValue(isCheckbox ? option.value === 'true' : option.value)}
            >
              <strong>{card.title ?? option.label}</strong>
              {card.help ? <small>{card.help}</small> : null}
              {card.was ? <em>{panelStrings.options.was(card.was)}</em> : null}
            </button>
          )
        })}
      </div>
      {description ? <p className="field-description">{description}</p> : null}
    </div>
  )
}

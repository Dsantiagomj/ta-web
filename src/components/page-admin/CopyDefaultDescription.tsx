'use client'

import { useField } from '@payloadcms/ui'
import type { FieldDescriptionClientProps } from 'payload'

import { siteCopyStrings } from '@/lib/site-copy/strings'

type Props = Pick<FieldDescriptionClientProps, 'path'> & {
  /** La ayuda de siempre del campo, si la tiene. */
  help?: string
  /** El texto que sale en la web mientras el campo está vacío. */
  defaultText: string
}

const t = siteCopyStrings.state

/**
 * Bajo un texto de «Portada e índices» o de «Ajustes del sitio»: si la web enseña el texto por
 * defecto o el de Torre (odd/tasks/panel-escritura.md, S9), y cómo volver al de siempre.
 */
export function CopyDefaultDescription({ path, help, defaultText }: Props) {
  const { value, setValue } = useField<string>({ path })
  const current = typeof value === 'string' ? value.trim() : ''

  return (
    <div className="field-description ta-copy-state">
      {help ? <p>{help}</p> : null}
      {!current ? (
        <p className="ta-copy-state__line">{t.empty(defaultText)}</p>
      ) : current === defaultText.trim() ? (
        <p className="ta-copy-state__line">{t.same}</p>
      ) : (
        <p className="ta-copy-state__line">
          {t.changed}{' '}
          <button
            type="button"
            className="btn btn--style-secondary btn--size-small ta-copy-state__reset"
            onClick={() => setValue('')}
          >
            {t.reset}
          </button>
        </p>
      )}
    </div>
  )
}

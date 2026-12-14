'use client'

import { useField } from '@payloadcms/ui'
import type { FieldDescriptionClientProps } from 'payload'

import { adsStrings } from '@/lib/ads/strings'

const t = adsStrings.dashboard

/** Bajo «Panel de la red» en «Publicidad»: la ayuda y, con una dirección https, el enlace. */
export function AdDashboardLink({ path }: Pick<FieldDescriptionClientProps, 'path'>) {
  const { value } = useField<string>({ path })
  const name = useField<string>({ path: path.replace(/dashboard$/, 'name') }).value
  let href: string | null = null
  try {
    const url = new URL(typeof value === 'string' ? value.trim() : '')
    if (url.protocol === 'https:') href = url.href
  } catch {
    href = null
  }
  // La descripción de Payload es flex: el texto y el enlace van en un mismo <span> para que el
  // espacio entre los dos no se pierda.
  return (
    <div className="field-description">
      <span>
        {t.description}
        {href ? (
          <>
            {' '}
            <a href={href} target="_blank" rel="noopener noreferrer">
              {t.open(typeof name === 'string' ? name.trim() : '')}
            </a>
          </>
        ) : null}
      </span>
    </div>
  )
}

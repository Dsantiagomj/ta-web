'use client'

import { useFormFields } from '@payloadcms/ui'

import { pageAdminStrings as t } from '@/lib/site-pages/admin-strings'
import { searchResult } from '@/lib/site-pages/preview'

const text = (value: unknown): string => (typeof value === 'string' ? value : '')

/**
 * «En Google»: cómo saldría la página en un resultado de búsqueda, con lo que Torre escribe
 * (odd/tasks/panel-escritura.md, S7). Va como campo `ui` y no guarda nada.
 */
export function SearchPreview() {
  const values = useFormFields(([fields]) => ({
    slug: text(fields.slug?.value),
    title: text(fields.title?.value),
    metaTitle: text(fields['seo.metaTitle']?.value),
    metaDescription: text(fields['seo.metaDescription']?.value),
  }))
  const result = searchResult(values)

  return (
    <aside className="ta-serp" aria-label={t.search.label}>
      <p className="ta-serp__label">{t.search.label}</p>
      <p className="ta-serp__url">{result.address}</p>
      <p className="ta-serp__title">{result.title || t.search.emptyTitle}</p>
      <p className="ta-serp__description">{result.description ?? t.search.emptyDescription}</p>
    </aside>
  )
}

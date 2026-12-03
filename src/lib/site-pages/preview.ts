import { SITE_HOST } from '../admin/strings'

import { pageAdminStrings } from './admin-strings'

// Lo que enseñan las vistas previas del panel de las páginas (SearchPreview y WherePreview),
// sin React para poder probarlo.

export interface SearchResult {
  /** «torrentearcano.com › frigost», como lo pinta Google. */
  address: string
  /** El título SEO o, vacío, el de la página (src/lib/pages/page.ts). */
  title: string
  /** La descripción SEO; null si está vacía y la web pone el principio del texto. */
  description: string | null
}

const blank = (value: string | null | undefined): string => value?.trim() ?? ''

/** El resultado de búsqueda de una página, con lo escrito en el formulario. */
export function searchResult(values: {
  slug?: string | null
  title?: string | null
  metaTitle?: string | null
  metaDescription?: string | null
}): SearchResult {
  const slug = blank(values.slug)
  return {
    address: slug ? `${SITE_HOST} › ${slug}` : SITE_HOST,
    title: blank(values.metaTitle) || blank(values.title),
    description: blank(values.metaDescription) || null,
  }
}

export interface BreadcrumbPreview {
  trail: string[]
  /** Hay página superior, pero no se abre (no está Publicada): la web no la pone. */
  parentHidden: boolean
}

/** Las migas de una página: como sitePageBreadcrumb, solo con la superior ya Publicada. */
export function breadcrumbPreview(values: {
  title: string | null | undefined
  parent: { title: string; state?: string } | null
}): BreadcrumbPreview {
  const shown = values.parent?.state === 'published' ? values.parent : null
  return {
    trail: [
      pageAdminStrings.home,
      ...(shown ? [shown.title] : []),
      blank(values.title) || pageAdminStrings.where.untitled,
    ],
    parentHidden: Boolean(values.parent && !shown),
  }
}

/** El id de la página superior, venga suelto o con su colección. */
export function parentId(value: unknown): string | null {
  const raw =
    value && typeof value === 'object' && 'value' in value
      ? (value as { value: unknown }).value
      : value
  if (typeof raw === 'number') return String(raw)
  return typeof raw === 'string' && raw.trim() ? raw.trim() : null
}

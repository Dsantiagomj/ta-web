import { cache } from 'react'

import { cachedDoc, sitePayload } from '@/lib/site/cached-read'
import type { PreviewOptions } from '@/lib/site/read-access'

import { readSitePage } from './queries'

export async function readPage(slug: string, options?: PreviewOptions) {
  return readSitePage(await sitePayload(), slug, options)
}

const readPublished = cachedDoc({
  key: 'site-page',
  collection: 'pages',
  area: 'paginas',
  label: 'La página',
  trimIn: 'src/lib/pages/queries.ts',
  read: readPage,
})

/**
 * La página suelta publicada del slug, una vez por petición (la piden la página y sus
 * metadatos). Nunca lee la petición: el borrador sale de vista-previa/[slug]/preview-data.ts.
 */
export const loadSitePage = cache(async (slug: string) => {
  const page = await readPublished(slug)
  return page && { page, preview: false }
})

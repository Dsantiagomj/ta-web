import config from '@payload-config'
import { unstable_cache } from 'next/cache'
import { getPayload } from 'payload'
import { cache } from 'react'

import { PAGES_REVALIDATE, PAGES_TAG } from '@/lib/pages/cache'
import { readSitePage, type ReadSitePageOptions } from '@/lib/pages/queries'
import { docTag } from '@/lib/site/doc-tag'

export async function readPage(slug: string, options?: ReadSitePageOptions) {
  return readSitePage(await getPayload({ config }), slug, options)
}

// Lo publicado, en caché con la etiqueta de las páginas (src/lib/pages/cache.ts) y la de la
// propia página, que caduca sola cuando cambia algo que solo enseña ella.
const readPublished = (slug: string) =>
  unstable_cache(() => readPage(slug), ['site-page', slug], {
    tags: [PAGES_TAG, docTag('pages', slug)],
    revalidate: PAGES_REVALIDATE,
  })()

/**
 * La página suelta publicada del slug, una vez por petición (la piden la página y sus
 * metadatos). Nunca lee la petición: el borrador sale de vista-previa/[slug]/preview-data.ts.
 */
export const loadSitePage = cache(async (slug: string) => {
  const page = await readPublished(slug)
  return page && { page, preview: false }
})

import config from '@payload-config'
import { unstable_cache } from 'next/cache'
import { getPayload } from 'payload'
import { cache } from 'react'

import { PAGES_REVALIDATE } from '@/lib/pages/cache'
import { readSitePage, type ReadSitePageOptions } from '@/lib/pages/queries'
import { warnNearCacheLimit } from '@/lib/site/cache-size'
import { dataTag, docTag } from '@/lib/site/doc-tag'

export async function readPage(slug: string, options?: ReadSitePageOptions) {
  return readSitePage(await getPayload({ config }), slug, options)
}

// Lo publicado, en caché con la etiqueta de la propia página y la de los datos de todas
// (src/lib/site/doc-tag.ts).
const readPublished = (slug: string) =>
  unstable_cache(
    async () =>
      warnNearCacheLimit(
        {
          area: 'paginas',
          slug,
          label: `La página ${slug}`,
          trimIn: 'src/lib/pages/queries.ts',
        },
        await readPage(slug),
      ),
    ['site-page', slug],
    {
      tags: [docTag('pages', slug), dataTag('pages')],
      revalidate: PAGES_REVALIDATE,
    },
  )()

/**
 * La página suelta publicada del slug, una vez por petición (la piden la página y sus
 * metadatos). Nunca lee la petición: el borrador sale de vista-previa/[slug]/preview-data.ts.
 */
export const loadSitePage = cache(async (slug: string) => {
  const page = await readPublished(slug)
  return page && { page, preview: false }
})

import config from '@payload-config'
import { unstable_cache } from 'next/cache'
import { getPayload } from 'payload'

import { ACHIEVEMENT_PAGES_TAG } from '@/lib/achievements/cache'
import { CHECKLISTS_TAG } from '@/lib/checklists/cache'
import { DOFUS_GUIDES_TAG } from '@/lib/dofus-guides/cache'
import { GUIDE_PAGES_REVALIDATE, GUIDE_PAGES_TAG } from '@/lib/guides/cache'
import { PAGES_TAG } from '@/lib/pages/cache'
import { readSitemapData } from '@/lib/seo/read-sitemap'
import { sitemapEntries, sitemapXml } from '@/lib/seo/sitemap'
import { SITEMAP_TAG } from '@/lib/site/doc-tag'
import { SITEMAP_CACHE_CONTROL } from '@/lib/site/edge-cache'
import { SITE_URL } from '@/lib/site/origin'

// Se pinta en cada petición, como robots.txt: el build no tiene base. Lo que se guarda es la
// lectura, con las etiquetas de lo que lista: los hooks de guías, logros, metalogros, guías de
// Dofus, checklists y páginas la caducan al publicar, y lo de fuera del panel se ve en un día.
//
// Una ruta y no el sitemap.ts de Next, que no deja elegir la cabecera: aquí la lleva solo una
// respuesta buena. Puesta en next.config, la CDN guardaría también un 500.
export const dynamic = 'force-dynamic'

const readData = unstable_cache(
  async () => readSitemapData(await getPayload({ config })),
  ['sitemap'],
  {
    tags: [
      GUIDE_PAGES_TAG,
      ACHIEVEMENT_PAGES_TAG,
      DOFUS_GUIDES_TAG,
      CHECKLISTS_TAG,
      PAGES_TAG,
      SITEMAP_TAG,
    ],
    revalidate: GUIDE_PAGES_REVALIDATE,
  },
)

export async function GET(): Promise<Response> {
  // /premium es una página pública sin documento en el panel: no sale de la lectura.
  const entries = sitemapEntries(await readData(), SITE_URL)
  const premium = `${SITE_URL.replace(/\/+$/, '')}/premium`
  const all = entries.some((entry) => entry.url === premium)
    ? entries
    : [...entries, { url: premium }]
  return new Response(sitemapXml(all), {
    headers: { 'Content-Type': 'application/xml', 'Cache-Control': SITEMAP_CACHE_CONTROL },
  })
}

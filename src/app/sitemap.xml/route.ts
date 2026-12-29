import { communityPlaces, plannerOpen } from '@/components/site/own-pages'
import { cachedList } from '@/lib/site/cached-read'
import { ACHIEVEMENT_PAGES_TAG } from '@/lib/achievements/cache'
import { ALMANAX_PATH } from '@/lib/almanax/path'
import { CHECKLISTS_TAG } from '@/lib/checklists/cache'
import { DOFUS_GUIDES_TAG } from '@/lib/dofus-guides/cache'
import { GAMES_PATH } from '@/lib/games/path'
import { GAMES } from '@/lib/games/rules'
import { GUIDE_PAGES_TAG } from '@/lib/guides/cache'
import { newsDays } from '@/lib/news/news'
import { NEWS_PATH } from '@/lib/news/path'
import { PAGES_TAG } from '@/lib/pages/cache'
import { PLANNER_HREF } from '@/lib/planner/client/strings'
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

const readData = cachedList(
  'sitemap',
  [
    GUIDE_PAGES_TAG,
    ACHIEVEMENT_PAGES_TAG,
    DOFUS_GUIDES_TAG,
    CHECKLISTS_TAG,
    PAGES_TAG,
    SITEMAP_TAG,
  ],
  readSitemapData,
)

export async function GET(): Promise<Response> {
  // El Almanax, /premium, los juegos y /novedades son páginas públicas sin documento en el panel: no salen de la
  // lectura. Las novedades cambian con la última publicada. El planificador, el tablero y los
  // intercambios entran solo con las cuentas abiertas a todos, como se indexan (`placeMetadata`).
  const origin = SITE_URL.replace(/\/+$/, '')
  const entries = sitemapEntries(await readData(), SITE_URL)
  const known = new Set(entries.map((entry) => entry.url))
  const own = [
    { url: `${origin}/premium` },
    ...[ALMANAX_PATH, GAMES_PATH, ...GAMES.map((game) => `${GAMES_PATH}/${game}`)].map((path) => ({
      url: `${origin}${path}`,
    })),
    {
      url: `${origin}${NEWS_PATH}`,
      lastModified: new Date(`${newsDays()[0].date}T00:00:00Z`),
    },
    ...[
      ...(plannerOpen(process.env) ? [PLANNER_HREF] : []),
      ...communityPlaces(process.env).map(({ href }) => href),
    ].map((path) => ({ url: `${origin}${path}` })),
  ]
  const all = [...entries, ...own.filter((entry) => !known.has(entry.url))]
  return new Response(sitemapXml(all), {
    headers: { 'Content-Type': 'application/xml', 'Cache-Control': SITEMAP_CACHE_CONTROL },
  })
}

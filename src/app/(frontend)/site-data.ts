import { unstable_cache } from 'next/cache'

import { LINEUP_SLUGS } from '@/components/home/lineup/cast'
import { WELL_READ } from '@/components/home/well-read'
import { WORLD_ZONES } from '@/components/home/world/zones'
import { ACHIEVEMENT_PAGES_TAG } from '@/lib/achievements/cache'
import { metalogrosIndexView } from '@/lib/achievements/metalogros'
import { readMetalogrosIndex } from '@/lib/achievements/queries'
import { wellReadGuides, worldZones } from '@/lib/achievements/world'
import { CHECKLIST_POSTER_TAG, CHECKLISTS_TAG } from '@/lib/checklists/cache'
import { readLineup } from '@/lib/checklists/lineup'
import { readRoutes } from '@/lib/checklists/routes'
import { checklistEntries, checklistNavItems, checklistTeaser } from '@/lib/checklists/list'
import { readChecklists, readChecklistTeaser } from '@/lib/checklists/queries'
import { DOFUS_GUIDES_TAG } from '@/lib/dofus-guides/cache'
import { dofusNavItems } from '@/lib/dofus-guides/nav'
import { readDofusList } from '@/lib/dofus-guides/queries'
import { GUIDE_PAGES_TAG } from '@/lib/guides/cache'
import { PAGES_TAG } from '@/lib/pages/cache'
import { pageNavItems } from '@/lib/pages/page'
import { readPageNav } from '@/lib/pages/queries'
import { SLUG_LOOKUP_TAGS } from '@/lib/redirects/cache'
import { cachedList, sitePayload } from '@/lib/site/cached-read'
import { dataTag } from '@/lib/site/doc-tag'
import { warnNearCacheLimit } from '@/lib/site/cache-size'
import { countSiteGuides } from '@/lib/site/counts'
import { fetchLiveState, LIVE_REVALIDATE, liveUrl } from '@/lib/site/live'
import { linkRedirects, readSlugLookup } from '@/lib/redirects/known-slugs'
import { readLiveSlugs } from '@/lib/site/live-slugs'
import { cachedSearchIndex } from '@/lib/search/cached-index'
import { titleLinks, type TitleLinks } from '@/lib/site/title-links'
import { type LiveSlug, withRedirects } from '@/lib/site/site-links'
import { SITE_COPY_TAG } from '@/lib/site-copy/cache'
import { readIndexTexts, readNavigation, readSiteSettings } from '@/lib/site-copy/queries'

// Las cifras de la cabecera cambian cuando cambian las guías: la misma etiqueta de caché
// que las páginas de guía, que los hooks de quest-guides caducan al guardar.
export const loadSiteCounts = cachedList('site-counts', [GUIDE_PAGES_TAG], countSiteGuides)

// Los Dofus del menú y de la búsqueda: cambian con las guías de Dofus y sus huevos, que
// caducan esta etiqueta al guardar (src/lib/dofus-guides/cache.ts).
export const loadDofusNav = cachedList('dofus-nav', [DOFUS_GUIDES_TAG], async (payload) =>
  dofusNavItems(await readDofusList(payload)),
)

// Las checklists, una sola lectura en caché para el índice /checklists, el menú, el pie, la
// búsqueda y la portada: la caducan las checklists y las guías de Dofus, de donde salen el
// huevo y el color (src/lib/checklists/cache.ts).
export const loadChecklists = cachedList('checklists', [CHECKLISTS_TAG], async (payload) =>
  checklistEntries(await readChecklists(payload)),
)

/** Lo que pinta el menú de cada checklist, sacado de loadChecklists. */
export const loadChecklistNav = async () => checklistNavItems(await loadChecklists())

// Lo que enseña la portada de cada checklist de su reparto (src/lib/checklists/lineup.ts): lee sus
// páginas, así que lleva las etiquetas del porcentaje de los carteles, que cambian con ellas.
export const loadHomeLineup = cachedList(
  'home-lineup',
  [CHECKLISTS_TAG, CHECKLIST_POSTER_TAG, dataTag('checklists')],
  () => readLineup(LINEUP_SLUGS),
)

// Por dónde pasa cada checklist publicada, para el índice /checklists (src/lib/checklists/routes.ts):
// lee sus páginas, como el reparto de la portada.
export const loadChecklistRoutes = cachedList(
  'checklist-routes-2',
  [CHECKLISTS_TAG, CHECKLIST_POSTER_TAG, dataTag('checklists')],
  async (payload) => {
    const published = (await readChecklists(payload)).filter(({ state }) => state === 'published')
    return readRoutes(published.map(({ slug }) => slug))
  },
)

// El índice de metalogros ya calculado, para su página y para el mapa de la portada, en caché con la etiqueta de las páginas de logro: la caducan las
// páginas de logro, los metalogros, las guías y Media (src/lib/achievements/cache.ts).
export const loadMetalogros = cachedList(
  'metalogros-index-2',
  [ACHIEVEMENT_PAGES_TAG],
  async (payload) =>
    warnNearCacheLimit(
      {
        area: 'metalogros',
        slug: 'metalogros',
        label: 'El índice de metalogros',
        trimIn: 'src/lib/achievements/metalogros.ts',
      },
      metalogrosIndexView(await readMetalogrosIndex(payload)),
    ),
)

/**
 * Las zonas del mapa de la portada y las misiones muy leídas de su hero, con lo que hay publicado
 * (src/lib/achievements/world.ts).
 */
export async function loadHomeWorld() {
  const [view, { guides }] = await Promise.all([
    loadMetalogros(),
    cachedSearchIndex(await sitePayload()),
  ])
  return {
    zones: worldZones(WORLD_ZONES, view, guides),
    wellRead: wellReadGuides(WELL_READ, view, guides),
  }
}

// La tarjeta «???» del índice, del global checklists-index: su hook caduca esta etiqueta.
export const loadChecklistTeaser = cachedList(
  'checklist-teaser',
  [CHECKLISTS_TAG],
  async (payload) => checklistTeaser(await readChecklistTeaser(payload)),
)

// Las páginas sueltas para el pie (los enlaces legales) y la búsqueda: las caducan los hooks
// de las páginas (src/lib/pages/cache.ts).
export const loadPageNav = cachedList('page-nav', [PAGES_TAG], async (payload) =>
  pageNavItems(await readPageNav(payload)),
)

// «Ajustes del sitio»: el pie, las redes y los metadatos de todas las páginas. Su hook y el de
// «Portada e índices» caducan esta etiqueta al guardar (src/lib/site-copy/cache.ts).
export const loadSiteSettings = cachedList('site-settings', [SITE_COPY_TAG], readSiteSettings)

// «Portada e índices»: los títulos, entradillas y SEO de la portada y de los tres índices.
export const loadIndexTexts = cachedList('index-texts', [SITE_COPY_TAG], readIndexTexts)

// «Navegación»: las secciones del menú, el pie y la portada, y los Dofus de la tarjeta del
// menú. Caduca al guardarla (la etiqueta de los textos del sitio) y con las guías de Dofus y sus
// huevos, de donde salen los destacados.
export const loadNavigation = cachedList(
  'navigation',
  [SITE_COPY_TAG, DOFUS_GUIDES_TAG],
  readNavigation,
)

// El directo de Torre, del worker de Twitch (src/lib/site/live.ts): una petición por minuto
// como mucho, sea cual sea el tráfico. Al caducar se sirve el valor de antes mientras se pide
// el nuevo, y un worker caído o lento se guarda como «sin directo», así que nunca frena una
// página más de una vez por minuto.
export const loadLiveState = unstable_cache(
  async () => fetchLiveState(liveUrl(process.env)),
  ['twitch-live'],
  { revalidate: LIVE_REVALIDATE },
)

// Lo que el sitio enseña en /<slug> (src/lib/site/live-slugs.ts), para pasar a relativos los
// enlaces de Torre a su propia web (src/lib/site/site-links.ts). Cambia cuando se publica o se
// cambia de dirección cualquier página: caduca con las etiquetas de todas ellas.
const readLiveSlugsCached = cachedList('live-slugs', SLUG_LOOKUP_TAGS, readLiveSlugs)

/**
 * Los títulos de lo publicado, para enlazar un nombre que Torre escribe en un texto libre
 * (src/lib/site/title-links.ts). Del índice de la búsqueda en caché, que caduca con cada página.
 */
export async function loadTitleLinks(): Promise<TitleLinks> {
  return titleLinks(await cachedSearchIndex(await sitePayload()))
}

/**
 * Si /<slug> es una página que el sitio enseña, leído una vez por petición. Lleva también las
 * direcciones cambiadas (resolveSiteLink las sigue hasta la página final): se leen de la misma
 * caché que usa el proxy, sin otra consulta.
 */
export async function loadLiveSlug(): Promise<LiveSlug> {
  const [list, lookup] = await Promise.all([readLiveSlugsCached(), loadSlugLookup()])
  const slugs = new Set(list)
  return withRedirects((slug) => slugs.has(slug), linkRedirects(lookup))
}

// A qué direcciones de primer nivel responde /<slug> algo que no es un 404 (el proxy manda el
// resto a la 404, que no se guarda) y a dónde llevan las cambiadas: caduca con las etiquetas
// de todas las páginas.
export const loadSlugLookup = cachedList('slug-lookup', SLUG_LOOKUP_TAGS, readSlugLookup)

import { revalidateTag } from 'next/cache'
import type { CollectionAfterChangeHook, CollectionAfterDeleteHook } from 'payload'

import { ACHIEVEMENT_PAGES_TAG } from '../lib/achievements/cache'
import { ADS_TAG } from '../lib/ads/cache'
import { ALMANAX_TAG } from '../lib/almanax/cache'
import { CHECKLIST_POSTER_TAG, CHECKLISTS_TAG } from '../lib/checklists/cache'
import { DOFUS_GUIDES_TAG } from '../lib/dofus-guides/cache'
import { GUIDE_PAGES_TAG } from '../lib/guides/cache'
import { PAGES_TAG } from '../lib/pages/cache'
import { REDIRECTS_TAG, SLUG_LOOKUP_TAGS } from '../lib/redirects/cache'
import { dropSlugSnapshot } from '../lib/redirects/slug-snapshot'
import { SECTION_PAGES_TAG } from '../lib/section-pages/cache'
import { SITE_COPY_TAG } from '../lib/site-copy/cache'
import { scheduleCdnPurge } from '../lib/site/cdn-purge'
import { dataTag, docTag, type PageCollection, SITEMAP_TAG } from '../lib/site/doc-tag'
import { noteStalePages } from '../lib/site/stale-pages'

import { type BodyBlockDoc, firstBodyImage } from '../lib/guides/page'

import { publicRevalidation, type SharedChange } from './public-change'
import {
  ids,
  pagesShowingAchievementPage,
  pagesShowingGroup,
  pagesShowingGuide,
} from './revalidate-dependents'

/**
 * Caduca una etiqueta de la caché de páginas: la siguiente visita lee lo publicado, sin
 * servir la versión vieja, y la CDN vacía su HTML para pedirla (src/lib/site/cdn-purge.ts). Si
 * es de la lista de direcciones, tira la copia del proxy (src/lib/redirects/slug-snapshot.ts).
 * Fuera de una petición de Next (la importación, los scripts con payload run, las pruebas) no
 * hay caché que tocar y Next lanza un invariante: solo se apunta, para que el script avise al
 * terminar (src/lib/site/stale-pages.ts); cualquier otro error sale.
 */
function expire(tag: string): void {
  try {
    revalidateTag(tag, { expire: 0 })
  } catch (error) {
    if (error instanceof Error && error.message.includes('static generation store missing')) {
      noteStalePages()
      return
    }
    throw error
  }
  if (SLUG_LOOKUP_TAGS.includes(tag)) dropSlugSnapshot()
  scheduleCdnPurge()
}

// Dos clases de etiqueta (src/lib/site/doc-tag.ts): las de las colecciones (GUIDE_PAGES_TAG…)
// van en las listas que salen en todas las páginas (el menú, las cifras, la búsqueda, los slugs,
// los índices); las de datos (dataTag, docTag), en la lectura de la página de cada documento.
// Caducar una lista vuelve a pintar el HTML de todas las páginas en su siguiente visita, pero con
// sus datos en caché: sin volver a leer Postgres.

/** Las listas y los datos de todas las guías (src/lib/guides/cache.ts). */
export function revalidateGuidePages(): void {
  expire(GUIDE_PAGES_TAG)
  expire(dataTag('quest-guides'))
}

/** Las listas y los datos de todas las páginas de logro (src/lib/achievements/cache.ts). */
export function revalidateAchievementPages(): void {
  expire(ACHIEVEMENT_PAGES_TAG)
  expire(dataTag('achievement-pages'))
}

/** Las listas y los datos de todas las guías de Dofus (src/lib/dofus-guides/cache.ts). */
export function revalidateDofusGuides(): void {
  expire(DOFUS_GUIDES_TAG)
  expire(dataTag('dofus-guides'))
}

/** Las listas y los datos de todas las checklists (src/lib/checklists/cache.ts). */
export function revalidateChecklists(): void {
  expire(CHECKLISTS_TAG)
  expire(dataTag('checklists'))
}

/** Las listas y los datos de todas las páginas sueltas (src/lib/pages/cache.ts). */
export function revalidatePages(): void {
  expire(PAGES_TAG)
  expire(dataTag('pages'))
}

/** Las clases y mazmorras del menú en caché (src/lib/section-pages/cache.ts). */
export function revalidateSectionPages(): void {
  expire(SECTION_PAGES_TAG)
}

/** Las redirecciones de dirección cambiada en caché (src/lib/redirects/cache.ts). */
export function revalidateRedirects(): void {
  expire(REDIRECTS_TAG)
}

/** Los textos del sitio en caché: Ajustes del sitio, Portada e índices (src/lib/site-copy/cache.ts). */
export function revalidateSiteCopy(): void {
  expire(SITE_COPY_TAG)
}

/** «Publicidad»: las redes del script de los anuncios y /ads.txt (src/lib/ads/cache.ts). */
export function revalidateAds(): void {
  expire(ADS_TAG)
}

/**
 * Las páginas que enseñan datos del juego (nombres, niveles e imágenes de misiones, objetos,
 * monstruos, PNJ, logros y mazmorras): guías, logros, guías de Dofus, checklists y el Almanax.
 */
export function revalidateGameData(): void {
  expire(ALMANAX_TAG)
  revalidateGuidePages()
  revalidateAchievementPages()
  revalidateDofusGuides()
  revalidateChecklists()
}

// Una «Corrección de Torre» guardada en el panel se ve en la siguiente visita. Un script sin
// cuenta (el refresco de DofusDB, que escribe miles de registros) no caduca nada por registro:
// «Traer ahora» caduca una vez al acabar (src/endpoints/game-data-refresh.ts), y `pnpm
// data:refresh`, que no puede, lo avisa.
export const revalidateGameDataAfterCorrection: CollectionAfterChangeHook = ({ doc, req }) => {
  if (req.user) revalidateGameData()
  else noteStalePages()
  return doc
}

/** Caduca la página de cada slug (los de antes y después de un cambio de dirección). */
function expireDocs(collection: PageCollection, slugs: Iterable<unknown>): void {
  for (const slug of new Set(slugs)) {
    if (typeof slug === 'string' && slug) expire(docTag(collection, slug))
  }
}

/** Caduca la página de un documento y lo que lee sus campos propios (el sitemap, su fecha). */
function expireOwn(collection: PageCollection, slug: string): void {
  expireDocs(collection, [slug])
  expire(SITEMAP_TAG)
}

const rowsOf = ({ before, after }: SharedChange) => [before, after].filter((row) => row !== null)
const slugsOf = (change: SharedChange) => rowsOf(change).map((row) => row.slug)
const touches = ({ paths }: SharedChange, fields: readonly string[]) =>
  paths.some((path) => fields.includes(path))

// Lo que se caduca al cambiar lo publicado de cada colección (src/collections/public-change.ts):
// un borrador no caduca nada; un cambio en campos que solo enseña su página caduca esa página;
// un cambio que leen otras páginas caduca esas páginas (src/collections/revalidate-dependents.ts)
// y, si cambia algo que leen las listas (listFields), las listas.
//
// ownOnly: los campos que ninguna otra lectura pinta. Un campo nuevo no va hasta comprobar que
// solo lo pinta su página. listFields: los que leen las listas de todas las páginas; publicar,
// despublicar o borrar (`_status`) siempre cuenta.
//
// fallback: si una búsqueda falla, todo lo de la colección y lo que la enseña, como antes.

/** El ID de un archivo en una fila sin poblar (o ya poblada, con su id). */
const mediaId = (media: unknown) =>
  typeof media === 'number' || typeof media === 'string'
    ? media
    : typeof media === 'object' && media !== null && 'id' in media
      ? (media as { id: unknown }).id
      : undefined

// Las listas leen de una guía su título, slug y nivel (la búsqueda, los enlaces por título),
// que esté publicada (las cifras, los slugs), y su misión (la búsqueda y el índice de
// metalogros). Las de los logros y las de los Dofus cuentan sus guías publicadas.
const GUIDE_LIST_FIELDS = ['_status', 'title', 'slug', 'quest', 'summary.level']

const revalidateGuideEverywhere = () => {
  revalidateGuidePages()
  revalidateAchievementPages()
  revalidateDofusGuides()
  revalidateChecklists()
  revalidatePages()
}

// La primera imagen de su cuerpo es la de la tarjeta «Siguiente misión» de la guía anterior, y su
// fondo, el paisaje de esa tarjeta: el cuerpo es propio mientras no cambie. Un archivo sin imagen que pintar no cuenta en la
// tarjeta y aquí sí: en ese caso raro, la tarjeta puede seguir vieja hasta un día.
export const questGuidesRevalidation = publicRevalidation('quest-guides', {
  derived: (row) => [
    firstBodyImage(row.body as BodyBlockDoc[] | undefined, mediaId),
    mediaId(row.background) ?? null,
  ],
  ownOnly: [
    'body',
    'seo',
    'originalUrl',
    'background',
    'importSnapshot',
    'contentUpdatedAt',
    'summary.rewardExperience',
    'summary.rewardExperienceMin',
    'summary.rewardKamas',
    'summary.rewardItems',
    'summary.rewardLevels',
    'summary.rewardNotes',
    'summary.rewards',
    'summary.startNpc',
    'summary.startX',
    'summary.startY',
    'summary.zone',
  ],
  own: (slug) => expireOwn('quest-guides', slug),
  shared: async (change) => {
    const rows = rowsOf(change)
    const shown = await pagesShowingGuide(
      change.req,
      ids(rows.map((row) => row.quest)),
      ids(rows.map((row) => row.id)),
      slugsOf(change),
    )
    expireDocs('quest-guides', [...slugsOf(change), ...shown.guides])
    expireDocs('achievement-pages', shown.achievements)
    expire(dataTag('dofus-guides'))
    expire(dataTag('checklists'))
    expire(SITEMAP_TAG)
    if (touches(change, GUIDE_LIST_FIELDS)) {
      expire(GUIDE_PAGES_TAG)
      expire(ACHIEVEMENT_PAGES_TAG)
      expire(DOFUS_GUIDES_TAG)
    }
  },
  fallback: revalidateGuideEverywhere,
})

// Media no tiene borradores. Un archivo nuevo todavía no sale en ninguna página: no caduca
// nada. Cambiar o borrar uno sí, porque es el icono o el render de todas y una captura de las
// páginas sueltas, y no se puede rastrear dónde sale.
export const revalidateMediaAfterChange: CollectionAfterChangeHook = ({ doc, operation }) => {
  if (operation !== 'create') revalidateGuideEverywhere()
  return doc
}

export const revalidateMediaAfterDelete: CollectionAfterDeleteHook = ({ doc }) => {
  revalidateGuideEverywhere()
  return doc
}

const revalidateAchievementEverywhere = () => {
  revalidateAchievementPages()
  revalidateGuidePages()
  revalidateDofusGuides()
  revalidateChecklists()
}

// Las listas leen de una página de logro su nombre, slug, estado, metalogro, orden, misiones, vías
// (reparten las filas que lleva cada logro del índice) y logro (el índice de metalogros, la búsqueda, las cifras, los slugs, las cifras de los Dofus).
const ACHIEVEMENT_LIST_FIELDS = [
  '_status',
  'name',
  'slug',
  'state',
  'group',
  'order',
  'quests',
  'paths',
  'achievement',
]

// Una página de logro sale en las guías de sus misiones (las migas y «Misión 2 de 3»), en las que
// cierran el logro anterior («El siguiente», con su paisaje), en todas
// las de su metalogro, en las guías de Dofus (las misiones y los puntos de cada logro) y en las
// checklists (el enlace de cada logro). Su texto y sus recompensas solo salen en su página.
export const achievementPagesRevalidation = publicRevalidation('achievement-pages', {
  ownOnly: ['intro', 'outro', 'prerequisites', 'rewards', 'importSnapshot', 'contentUpdatedAt'],
  own: (slug) => expireOwn('achievement-pages', slug),
  shared: async (change) => {
    const shown = await pagesShowingAchievementPage(change.req, rowsOf(change))
    expireDocs('achievement-pages', [...slugsOf(change), ...shown.achievements])
    expireDocs('quest-guides', shown.guides)
    expire(dataTag('dofus-guides'))
    expire(dataTag('checklists'))
    expire(SITEMAP_TAG)
    if (touches(change, ACHIEVEMENT_LIST_FIELDS)) {
      expire(ACHIEVEMENT_PAGES_TAG)
      expire(GUIDE_PAGES_TAG)
      expire(DOFUS_GUIDES_TAG)
    }
  },
  fallback: revalidateAchievementEverywhere,
})

// Un metalogro sale en el índice de metalogros y la búsqueda (todo lo suyo) y, por su nombre y
// su slug, en las migas de sus páginas de logro y de las guías de sus misiones.
export const achievementGroupsRevalidation = publicRevalidation('achievement-groups', {
  shared: async (change) => {
    const id = ids(rowsOf(change).map((row) => row.id))[0]
    if (id !== undefined && touches(change, ['_status', 'name', 'slug'])) {
      const shown = await pagesShowingGroup(change.req, id)
      expireDocs('achievement-pages', shown.achievements)
      expireDocs('quest-guides', shown.guides)
    }
    expire(ACHIEVEMENT_PAGES_TAG)
    expire(GUIDE_PAGES_TAG)
    expire(SITEMAP_TAG)
  },
  fallback: revalidateAchievementEverywhere,
})

// Las listas leen de una guía de Dofus lo del menú, el índice y la búsqueda (readDofusList), y
// las de las checklists su color y su huevo.
const DOFUS_LIST_FIELDS = [
  '_status',
  'name',
  'slug',
  'state',
  'order',
  'level',
  'tag',
  'color',
  'aliases',
  'dofus',
  'egg',
  'parts',
]

// Una guía de Dofus sale en las demás (la anterior y la siguiente) y en las checklists (el
// huevo, el color y las migas): son pocas, caducan todas sus páginas.
export const dofusGuidesRevalidation = publicRevalidation('dofus-guides', {
  ownOnly: [
    'intro',
    'body',
    'outro',
    'rewards',
    'prerequisites',
    'video',
    'videoPoster',
    'originalUrl',
    'importSnapshot',
    'contentUpdatedAt',
  ],
  own: (slug) => expireOwn('dofus-guides', slug),
  shared: (change) => {
    expire(dataTag('dofus-guides'))
    expire(dataTag('checklists'))
    expire(SITEMAP_TAG)
    if (touches(change, DOFUS_LIST_FIELDS)) {
      expire(DOFUS_GUIDES_TAG)
      expire(CHECKLISTS_TAG)
    }
  },
  fallback: () => {
    revalidateDofusGuides()
    revalidateGuidePages()
    revalidateChecklists()
  },
})

// Las listas leen de una checklist lo del índice, el menú y la búsqueda (readChecklists).
const CHECKLIST_LIST_FIELDS = [
  '_status',
  'name',
  'slug',
  'state',
  'order',
  'description',
  'legacyHref',
  'dofusGuide',
  'card',
]

// Los que solo enseña su página. Sus pasos los lee también el porcentaje de los carteles.
const CHECKLIST_OWN_FIELDS = [
  'steps',
  'needsFromGuides',
  'completedBy',
  'prerequisites',
  'ambience',
  'importSnapshot',
  'contentUpdatedAt',
]

// Los que leen otras checklists y nadie más: las que llevan «Almas para el Ocre» sacan de la de
// almas cuáles pide su misión y cuáles ocultó Torre (readCaptures, src/lib/checklists/queries.ts).
const CHECKLIST_SOUL_FIELDS = ['kind', 'soulsQuest', 'soulOverrides']

// Una checklist sale en las demás (sus nombres, y sus almas) y en la guía de su Dofus: son pocas,
// caducan todas sus páginas.
export const checklistsRevalidation = publicRevalidation('checklists', {
  ownOnly: CHECKLIST_OWN_FIELDS,
  own: (slug) => {
    expireOwn('checklists', slug)
    expire(CHECKLIST_POSTER_TAG)
  },
  shared: (change) => {
    expire(dataTag('checklists'))
    expire(CHECKLIST_POSTER_TAG)
    expire(SITEMAP_TAG)
    const onlyChecklists = [...CHECKLIST_OWN_FIELDS, ...CHECKLIST_SOUL_FIELDS]
    if (change.paths.every((path) => onlyChecklists.includes(path))) return
    expire(dataTag('dofus-guides'))
    if (touches(change, CHECKLIST_LIST_FIELDS)) expire(CHECKLISTS_TAG)
  },
  fallback: () => {
    revalidateChecklists()
    revalidateDofusGuides()
  },
})

// Las listas leen de una página suelta su título, slug, estado y dirección vieja (el pie, la
// búsqueda, los slugs), y las demás páginas lo mismo (sus migas y enlaces): caducan todas.
const PAGE_LIST_FIELDS = ['_status', 'title', 'slug', 'state', 'legacyHref']

export const pagesRevalidation = publicRevalidation('pages', {
  ownOnly: ['body', 'seo', 'importSnapshot', 'contentUpdatedAt'],
  own: (slug) => expireOwn('pages', slug),
  shared: (change) => {
    expireDocs('pages', slugsOf(change))
    expire(dataTag('pages'))
    expire(SITEMAP_TAG)
    if (touches(change, PAGE_LIST_FIELDS)) expire(PAGES_TAG)
  },
  fallback: revalidatePages,
})

// Las clases y mazmorras solo salen en las listas del menú.
export const sectionPagesRevalidation = (collection: 'class-pages' | 'dungeon-pages') =>
  publicRevalidation(collection, {
    shared: revalidateSectionPages,
    fallback: revalidateSectionPages,
  })

import { revalidateTag } from 'next/cache'
import type { CollectionAfterChangeHook, CollectionAfterDeleteHook } from 'payload'

import { ACHIEVEMENT_PAGES_TAG } from '../lib/achievements/cache'
import { CHECKLIST_POSTER_TAG, CHECKLISTS_TAG } from '../lib/checklists/cache'
import { DOFUS_GUIDES_TAG } from '../lib/dofus-guides/cache'
import { GUIDE_PAGES_TAG } from '../lib/guides/cache'
import { PAGES_TAG } from '../lib/pages/cache'
import { REDIRECTS_TAG } from '../lib/redirects/cache'
import { SECTION_PAGES_TAG } from '../lib/section-pages/cache'
import { SITE_COPY_TAG } from '../lib/site-copy/cache'
import { docTag, type PageCollection, SITEMAP_TAG } from '../lib/site/doc-tag'

import { type BodyBlockDoc, firstBodyImage } from '../lib/guides/page'

import { publicRevalidation } from './public-change'

/**
 * Caduca una etiqueta de la caché de páginas: la siguiente visita lee lo publicado, sin
 * servir la versión vieja. Fuera de una petición de Next (la importación, los scripts con
 * payload run, las pruebas) no hay caché que tocar y Next lanza un invariante: se ignora;
 * cualquier otro error sale.
 */
function expire(tag: string): void {
  try {
    revalidateTag(tag, { expire: 0 })
  } catch (error) {
    if (error instanceof Error && error.message.includes('static generation store missing')) {
      return
    }
    throw error
  }
}

/** Las guías en caché (src/lib/guides/cache.ts). */
export function revalidateGuidePages(): void {
  expire(GUIDE_PAGES_TAG)
}

/** Las páginas de logro en caché (src/lib/achievements/cache.ts). */
export function revalidateAchievementPages(): void {
  expire(ACHIEVEMENT_PAGES_TAG)
}

/** Las guías de Dofus en caché (src/lib/dofus-guides/cache.ts). */
export function revalidateDofusGuides(): void {
  expire(DOFUS_GUIDES_TAG)
}

/** Las checklists en caché (src/lib/checklists/cache.ts). */
export function revalidateChecklists(): void {
  expire(CHECKLISTS_TAG)
}

/** Las páginas sueltas en caché (src/lib/pages/cache.ts). */
export function revalidatePages(): void {
  expire(PAGES_TAG)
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

/**
 * Las páginas que enseñan datos del juego (nombres, niveles e imágenes de misiones, objetos,
 * monstruos, PNJ, logros y mazmorras): guías, logros, guías de Dofus y checklists.
 */
export function revalidateGameData(): void {
  revalidateGuidePages()
  revalidateAchievementPages()
  revalidateDofusGuides()
  revalidateChecklists()
}

// Una «Corrección de Torre» guardada en el panel se ve en la siguiente visita. Un script sin
// cuenta (el refresco de DofusDB, que escribe miles de registros) no caduca nada por registro:
// «Traer ahora» caduca una vez al acabar (src/endpoints/game-data-refresh.ts).
export const revalidateGameDataAfterCorrection: CollectionAfterChangeHook = ({ doc, req }) => {
  if (req.user) revalidateGameData()
  return doc
}

/** Caduca la página de un documento y lo que lee sus campos propios (el sitemap, su fecha). */
function expireOwn(collection: PageCollection, slug: string): void {
  expire(docTag(collection, slug))
  expire(SITEMAP_TAG)
}

// Lo que se caduca al cambiar lo publicado de cada colección (src/collections/public-change.ts):
// un borrador no caduca nada; un cambio en campos que solo enseña su página caduca esa página;
// lo demás caduca todo lo de la colección y lo que la enseña, como siempre.
//
// ownOnly: los campos que ninguna otra lectura pinta. Los que leen otras páginas (el slug, el
// título, la misión, el estado; en las guías, summary.needs, summary.prerequisites y
// summary.level, que leen los logros, las checklists y la búsqueda) no van: cambiarlos caduca
// todo. Un campo nuevo tampoco va hasta comprobar que solo lo pinta su página.

/** El ID de un archivo en una fila sin poblar (o ya poblada, con su id). */
const mediaId = (media: unknown) =>
  typeof media === 'number' || typeof media === 'string'
    ? media
    : typeof media === 'object' && media !== null && 'id' in media
      ? (media as { id: unknown }).id
      : undefined

// Una guía publicada enlaza su tarjeta en el logro, su fila en la guía de Dofus, su misión en
// la checklist, su título en la búsqueda y en el menú. La primera imagen de su cuerpo es la de
// la tarjeta «Siguiente misión» de la guía anterior: el cuerpo es propio mientras no cambie.
// Un archivo sin imagen que pintar no cuenta en la tarjeta y aquí sí: en ese caso raro, la
// tarjeta puede seguir vieja hasta un día.
export const questGuidesRevalidation = publicRevalidation('quest-guides', {
  shared: (row) => firstBodyImage(row.body as BodyBlockDoc[] | undefined, mediaId),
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
  all: () => {
    revalidateGuidePages()
    revalidateAchievementPages()
    revalidateDofusGuides()
    revalidateChecklists()
    revalidatePages()
  },
})

// Media no tiene borradores. Un archivo nuevo todavía no sale en ninguna página: no caduca
// nada. Cambiar o borrar uno sí, porque es el icono o el render de todas y una captura de las
// páginas sueltas.
const revalidateMedia = () => {
  revalidateGuidePages()
  revalidateAchievementPages()
  revalidateDofusGuides()
  revalidateChecklists()
  revalidatePages()
}

export const revalidateMediaAfterChange: CollectionAfterChangeHook = ({ doc, operation }) => {
  if (operation !== 'create') revalidateMedia()
  return doc
}

export const revalidateMediaAfterDelete: CollectionAfterDeleteHook = ({ doc }) => {
  revalidateMedia()
  return doc
}

// Una página de logro o un metalogro salen también en las guías (sus migas y «Misión 2 de
// 3»), en las guías de Dofus (las misiones de cada logro) y en las checklists (el enlace de
// cada logro). Esas lecturas traen la página entera (sin select), así que no hay campos
// propios: un cambio publicado caduca todo, un borrador nada.
const revalidateAchievementEverywhere = () => {
  revalidateAchievementPages()
  revalidateGuidePages()
  revalidateDofusGuides()
  revalidateChecklists()
}

export const achievementPagesRevalidation = publicRevalidation('achievement-pages', {
  all: revalidateAchievementEverywhere,
})

export const achievementGroupsRevalidation = publicRevalidation('achievement-groups', {
  all: revalidateAchievementEverywhere,
})

// Una guía de Dofus sale en su página y en el índice, y el menú de todas las páginas
// enlaza los Dofus publicados: la caché de las guías también caduca. Su checklist toma de
// ella el huevo, el color y las migas; el informe de mazmorras, sus «Necesitarás».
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
  all: () => {
    revalidateDofusGuides()
    revalidateGuidePages()
    revalidateChecklists()
  },
})

// Una checklist publicada sale en el índice, el menú, la búsqueda y la guía de su Dofus. Sus
// pasos los lee también el porcentaje de los carteles del índice.
export const checklistsRevalidation = publicRevalidation('checklists', {
  ownOnly: [
    'steps',
    'completedBy',
    'prerequisites',
    'kind',
    'ambience',
    'soulsQuest',
    'soulOverrides',
    'importSnapshot',
    'contentUpdatedAt',
  ],
  own: (slug) => {
    expireOwn('checklists', slug)
    expire(CHECKLIST_POSTER_TAG)
  },
  all: () => {
    revalidateChecklists()
    revalidateDofusGuides()
  },
})

// Una página suelta sale también en el pie (los enlaces legales), la búsqueda, el sitemap y
// las migas y enlaces de otras páginas, que leen su título, slug, estado y dirección vieja.
export const pagesRevalidation = publicRevalidation('pages', {
  ownOnly: ['body', 'seo', 'importSnapshot', 'contentUpdatedAt'],
  own: (slug) => expireOwn('pages', slug),
  all: revalidatePages,
})

// Las clases y mazmorras solo salen en las listas del menú.
export const sectionPagesRevalidation = (collection: 'class-pages' | 'dungeon-pages') =>
  publicRevalidation(collection, { all: revalidateSectionPages })

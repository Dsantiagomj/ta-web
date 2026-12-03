import { revalidateTag } from 'next/cache'
import type { CollectionAfterChangeHook, CollectionAfterDeleteHook } from 'payload'

import { ACHIEVEMENT_PAGES_TAG } from '../lib/achievements/cache'
import { CHECKLISTS_TAG } from '../lib/checklists/cache'
import { DOFUS_GUIDES_TAG } from '../lib/dofus-guides/cache'
import { GUIDE_PAGES_TAG } from '../lib/guides/cache'
import { PAGES_TAG } from '../lib/pages/cache'
import { REDIRECTS_TAG } from '../lib/redirects/cache'
import { SECTION_PAGES_TAG } from '../lib/section-pages/cache'
import { SITE_COPY_TAG } from '../lib/site-copy/cache'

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

// Las guías y Media salen en todas las páginas: una guía publicada enlaza su tarjeta en el
// logro, su fila en la guía de Dofus y su misión en la checklist, y un archivo es el icono o
// el render de todas y una captura de las páginas sueltas.
export const revalidateGuidePagesAfterChange: CollectionAfterChangeHook = ({ doc }) => {
  revalidateGuidePages()
  revalidateAchievementPages()
  revalidateDofusGuides()
  revalidateChecklists()
  revalidatePages()
  return doc
}

export const revalidateGuidePagesAfterDelete: CollectionAfterDeleteHook = ({ doc }) => {
  revalidateGuidePages()
  revalidateAchievementPages()
  revalidateDofusGuides()
  revalidateChecklists()
  revalidatePages()
  return doc
}

// Una página de logro o un metalogro salen también en las guías (sus migas y «Misión 2 de
// 3»), en las guías de Dofus (las misiones de cada logro) y en las checklists (el enlace de
// cada logro).
export const revalidateAchievementPagesAfterChange: CollectionAfterChangeHook = ({ doc }) => {
  revalidateAchievementPages()
  revalidateGuidePages()
  revalidateDofusGuides()
  revalidateChecklists()
  return doc
}

export const revalidateAchievementPagesAfterDelete: CollectionAfterDeleteHook = ({ doc }) => {
  revalidateAchievementPages()
  revalidateGuidePages()
  revalidateDofusGuides()
  revalidateChecklists()
  return doc
}

// Una guía de Dofus sale en su página y en el índice, y el menú de todas las páginas
// enlaza los Dofus publicados: la caché de las guías también caduca. Su checklist toma de
// ella el huevo, el color y las migas.
export const revalidateDofusGuidesAfterChange: CollectionAfterChangeHook = ({ doc }) => {
  revalidateDofusGuides()
  revalidateGuidePages()
  revalidateChecklists()
  return doc
}

export const revalidateDofusGuidesAfterDelete: CollectionAfterDeleteHook = ({ doc }) => {
  revalidateDofusGuides()
  revalidateGuidePages()
  revalidateChecklists()
  return doc
}

// Una checklist guardada, publicada o borrada: la siguiente visita lee la nueva, también en
// la guía de su Dofus, que enlaza la checklist cuando está publicada en la web.
export const revalidateChecklistsAfterChange: CollectionAfterChangeHook = ({ doc }) => {
  revalidateChecklists()
  revalidateDofusGuides()
  return doc
}

export const revalidateChecklistsAfterDelete: CollectionAfterDeleteHook = ({ doc }) => {
  revalidateChecklists()
  revalidateDofusGuides()
  return doc
}

// Una página suelta guardada, publicada o borrada: la siguiente visita lee la nueva, también
// el pie (los enlaces legales), la búsqueda y el sitemap, que leen con la misma etiqueta.
export const revalidatePagesAfterChange: CollectionAfterChangeHook = ({ doc }) => {
  revalidatePages()
  return doc
}

export const revalidatePagesAfterDelete: CollectionAfterDeleteHook = ({ doc }) => {
  revalidatePages()
  return doc
}

export const revalidateSectionPagesAfterChange: CollectionAfterChangeHook = ({ doc }) => {
  revalidateSectionPages()
  return doc
}

export const revalidateSectionPagesAfterDelete: CollectionAfterDeleteHook = ({ doc }) => {
  revalidateSectionPages()
  return doc
}

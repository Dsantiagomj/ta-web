import type { Metadata } from 'next'

import { ChecklistsIndex } from '@/components/checklists/ChecklistsIndex'
import { CHECKLISTS_INDEX_PATH } from '@/lib/checklists/path'
import { indexMetadata } from '@/lib/site-copy/metadata'

import {
  loadChecklistRoutes,
  loadChecklists,
  loadChecklistTeaser,
  loadIndexTexts,
  loadSiteSettings,
} from '../../site-data'
import { type IndexParams, noStaticIndex, onlyIndex } from '../../index-route'

// Se genera una vez y la CDN la guarda; se regenera cada día como mucho o al guardar en
// el panel (las etiquetas de abajo), como /<slug> (src/app/(frontend)/[slug]/page.tsx).
export const revalidate = 86400

export const generateStaticParams = noStaticIndex

// El título y la descripción son de «Portada e índices»; el nombre del sitio y la imagen al
// compartir, de «Ajustes del sitio».
export async function generateMetadata(): Promise<Metadata> {
  const [texts, settings] = await Promise.all([loadIndexTexts(), loadSiteSettings()])
  return indexMetadata(CHECKLISTS_INDEX_PATH, texts.checklists.seo, settings)
}

/**
 * El índice de las checklists (DESIGN.md, Checklists index), con la misma lectura en caché
 * que el menú (loadChecklists), por dónde pasa cada una y la tarjeta «???». Por dónde vas lo pide
 * la isla, solo si el navegador tiene progreso (GET /api/checklists/poster-progress).
 */
export default async function ChecklistsPage({ params }: { params: IndexParams }) {
  await onlyIndex(params)
  const [entries, routes, teaser, texts] = await Promise.all([
    loadChecklists(),
    loadChecklistRoutes(),
    loadChecklistTeaser(),
    loadIndexTexts(),
  ])
  return (
    <ChecklistsIndex entries={entries} routes={routes} teaser={teaser} texts={texts.checklists} />
  )
}

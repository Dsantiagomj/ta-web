// Lo publicado de una checklist, en caché: la misma lectura para su página
// (src/app/(frontend)/[slug]/slug-source.ts) y para lo que pide el porcentaje de los carteles del
// índice (src/endpoints/checklist-poster-progress.ts).
import { cache } from 'react'

import { cachedDoc, sitePayload } from '../site/cached-read'
import { SITE_URL } from '../site/origin'

import type { ChecklistData } from './page'
import { readChecklist, readChecklistDetails } from './queries'

export const readPublishedChecklist = cachedDoc({
  key: 'checklist',
  collection: 'checklists',
  area: 'checklists',
  label: 'La checklist',
  trimIn: 'src/lib/checklists/compact.ts',
  read: async (slug) => readChecklist(await sitePayload(), slug),
})

/**
 * Quién da cada misión de una checklist publicada y dónde está cada objetivo, en su propia
 * entrada: es la mitad de grande que la checklist, y juntas pasarían del límite de Next (2 MB).
 */
export const readPublishedDetails = cachedDoc({
  key: 'checklist-details',
  collection: 'checklists',
  area: 'checklists-detalles',
  label: 'El detalle de la checklist',
  trimIn: 'src/lib/checklists/details.ts',
  read: async (slug) => readChecklistDetails(await sitePayload(), slug),
})

/**
 * La checklist publicada del slug, una vez por petición, también En preparación (la página
 * manda esas a la checklist de Squarespace). Nunca lee la petición: el borrador sale de
 * vista-previa/[slug]/preview-data.ts.
 */
export const loadChecklist = cache(
  async (slug: string): Promise<(ChecklistData & { preview: boolean }) | null> => {
    const stored = await readPublishedChecklist(slug)
    return stored && { ...stored, siteUrl: SITE_URL, preview: false }
  },
)

/** Quién da cada misión de la checklist y dónde está cada objetivo, una vez por petición. */
export const loadChecklistDetails = cache(readPublishedDetails)

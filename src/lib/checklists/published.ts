// Lo publicado de una checklist, en caché con la etiqueta de las checklists (./cache.ts): la
// misma lectura para su página (src/app/(frontend)/[slug]/slug-source.ts) y para lo que pide
// el porcentaje de los carteles del índice (src/endpoints/checklist-poster-progress.ts). La
// configuración de Payload se carga dentro de la función: importarla arriba haría un ciclo con
// las colecciones, que montan ese endpoint.
import { unstable_cache } from 'next/cache'
import { getPayload } from 'payload'
import { cache } from 'react'

import { warnNearCacheLimit } from '../site/cache-size'
import { dataTag, docTag } from '../site/doc-tag'
import { SITE_URL } from '../site/origin'

import { CHECKLISTS_REVALIDATE } from './cache'
import type { ChecklistData } from './page'
import { readChecklist, readChecklistDetails } from './queries'

// Con la etiqueta de la propia checklist y la de los datos de todas (src/lib/site/doc-tag.ts).
export const readPublishedChecklist = (slug: string) =>
  unstable_cache(
    async () => {
      const { default: config } = await import('@payload-config')
      return warnNearCacheLimit(
        {
          area: 'checklists',
          slug,
          label: `La checklist ${slug}`,
          trimIn: 'src/lib/checklists/compact.ts',
        },
        await readChecklist(await getPayload({ config }), slug),
      )
    },
    ['checklist', slug],
    {
      tags: [docTag('checklists', slug), dataTag('checklists')],
      revalidate: CHECKLISTS_REVALIDATE,
    },
  )()

/**
 * Quién da cada misión de una checklist publicada y dónde está cada objetivo, en su propia
 * entrada: es la mitad de grande que la checklist, y juntas pasarían del límite de Next (2 MB).
 */
export const readPublishedDetails = (slug: string) =>
  unstable_cache(
    async () => {
      const { default: config } = await import('@payload-config')
      return warnNearCacheLimit(
        {
          area: 'checklists-detalles',
          slug,
          label: `El detalle de la checklist ${slug}`,
          trimIn: 'src/lib/checklists/details.ts',
        },
        await readChecklistDetails(await getPayload({ config }), slug),
      )
    },
    ['checklist-details', slug],
    {
      tags: [docTag('checklists', slug), dataTag('checklists')],
      revalidate: CHECKLISTS_REVALIDATE,
    },
  )()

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

// Lo publicado de una checklist, en caché con la etiqueta de las checklists (./cache.ts): la
// misma lectura para su página (src/app/(frontend)/[slug]/checklist-data.ts) y para lo que pide
// el porcentaje de los carteles del índice (src/endpoints/checklist-poster-progress.ts). La
// configuración de Payload se carga dentro de la función: importarla arriba haría un ciclo con
// las colecciones, que montan ese endpoint.
import * as Sentry from '@sentry/nextjs'
import { unstable_cache } from 'next/cache'
import { getPayload } from 'payload'

import { CHECKLISTS_REVALIDATE, CHECKLISTS_TAG } from './cache'
import { warnNearCacheLimit } from './cache-size'
import { readChecklist } from './queries'

// Cerca del límite de Next: al log y a Sentry (sin SDK iniciado, local y CI, no envía nada), un
// aviso por checklist (fingerprint) para enterarse antes de que Next deje de guardarla.
const reportNearLimit = (message: string, { slug, size }: { slug: string; size: number }) => {
  console.warn(message)
  Sentry.captureMessage(message, {
    level: 'warning',
    fingerprint: ['checklist-cache-near-limit', slug],
    tags: { area: 'checklists-cache' },
    extra: { slug, size },
  })
}

export const readPublishedChecklist = unstable_cache(
  async (slug: string) => {
    const { default: config } = await import('@payload-config')
    return warnNearCacheLimit(
      slug,
      await readChecklist(await getPayload({ config }), slug),
      reportNearLimit,
    )
  },
  ['checklist'],
  { tags: [CHECKLISTS_TAG], revalidate: CHECKLISTS_REVALIDATE },
)

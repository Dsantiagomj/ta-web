import { unstable_cache } from 'next/cache'
import type { Endpoint, Payload } from 'payload'

import { CHECKLIST_POSTER_TAG, CHECKLISTS_TAG } from '../lib/checklists/cache'
import { checklistEntries } from '../lib/checklists/list'
import { readPosterModels } from '../lib/checklists/poster-models'
import { withCardData, type PosterProgressModel } from '../lib/checklists/poster-progress'
import { POSTER_PROGRESS_PATH } from '../lib/checklists/poster-progress-url'
import { readChecklists } from '../lib/checklists/queries'
import { DATA_CACHE_REVALIDATE } from '../lib/site/data-cache'
import { dataTag } from '../lib/site/doc-tag'
import { keyedRead, sharedRead } from '../lib/site/shared-read'

// GET /api/checklists/poster-progress: lo que pide el motor del porcentaje de cada cartel del
// índice /checklists, de cada checklist Publicada (src/lib/checklists/poster-models.ts), con el
// huevo de su Dofus para el diálogo de importar del primer inicio de sesión. La
// isla del índice lo pide solo cuando el navegador tiene progreso guardado, así que no viaja a
// quien no ha marcado nada. Va en la colección checklists, así que Payload lo sirve bajo su
// ruta. Se lee como un visitante, en caché con la etiqueta de las checklists, y el navegador lo
// guarda cinco minutos.

const CACHE_CONTROL = 'public, max-age=300, stale-while-revalidate=3600'

/** La respuesta, en JSON tal cual: la comprime Next (ver searchIndexResponse). */
export function posterProgressResponse(models: PosterProgressModel[]): Response {
  return Response.json(models, { headers: { 'Cache-Control': CACHE_CONTROL } })
}

/**
 * La lista de checklists, los pasos de todas (CHECKLIST_POSTER_TAG) y sus datos: lee la página
 * de cada una, con lo que enseña de guías, logros y guías de Dofus (los niveles de sus misiones
 * pesan en el porcentaje), y un unstable_cache anidado no pasa sus etiquetas al de fuera.
 */
export const POSTER_PROGRESS_TAGS = [CHECKLISTS_TAG, CHECKLIST_POSTER_TAG, dataTag('checklists')]

// No usa cachedList (src/lib/site/cached-read.ts), que abre su propio Payload: aquí lo da quien pide.
/**
 * Los modelos de las publicadas; los usan también el mapa del equipo (lib/members/team-checklists.ts)
 * y el Resumen de /cuenta (lib/members/adventures.ts).
 */
export const readPublishedModels = (payload: Payload) =>
  unstable_cache(
    keyedRead(() =>
      sharedRead('checklist-poster-models', async () => {
        const published = (await readChecklists(payload)).filter((doc) => doc.state === 'published')
        const models = await readPosterModels(published.map((doc) => doc.slug))
        // El nombre y el huevo de cada una van para el diálogo de importar, que no tiene los
        // carteles. La clave cambió con el nombre de cada paso: lo guardado antes no lo tenía.
        return withCardData(models, checklistEntries(published))
      }),
    ),
    ['checklist-poster-models-3'],
    { tags: POSTER_PROGRESS_TAGS, revalidate: DATA_CACHE_REVALIDATE },
  )()

export const checklistPosterProgressEndpoint: Endpoint = {
  path: POSTER_PROGRESS_PATH,
  method: 'get',
  handler: async (req) => posterProgressResponse(await readPublishedModels(req.payload)),
}

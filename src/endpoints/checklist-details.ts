import { unstable_cache } from 'next/cache'
import type { Endpoint, PayloadRequest } from 'payload'

import { CHECKLISTS_REVALIDATE } from '../lib/checklists/cache'
import { dataTag, docTag } from '../lib/site/doc-tag'
import { PREVIEW_PARAM } from '../lib/checklists/details-url'
import type { ChecklistDetails } from '../lib/checklists/details'
import { readChecklistDetails } from '../lib/checklists/queries'
import type { User } from '../payload-types'

// GET /api/checklists/<slug>/details: lo que la isla de la página de una checklist carga
// después de pintarla (quién da cada misión, dónde, y sus objetivos con coordenadas). Va en
// la colección checklists, así que Payload lo sirve bajo su ruta.
//
// Un visitante lee lo publicado, en caché con la etiqueta de las checklists
// (src/lib/checklists/cache.ts), y el navegador lo guarda cinco minutos. Como la página de
// /vista-previa/<slug>, solo una sesión del panel que pide la vista previa (?vista-previa=1, que
// la isla añade desde esa dirección) lee el último borrador, que no se guarda en ninguna caché.
// Sin sesión, el parámetro no hace nada: nunca sale un borrador.

export const CHECKLIST_DETAILS_CACHE_CONTROL = 'public, max-age=300, stale-while-revalidate=3600'

/** La respuesta, en JSON tal cual: la comprime Next (ver searchIndexResponse). */
export function checklistDetailsResponse(
  details: ChecklistDetails,
  privateRead: boolean,
): Response {
  return Response.json(details, {
    headers: {
      'Cache-Control': privateRead ? 'private, no-store' : CHECKLIST_DETAILS_CACHE_CONTROL,
    },
  })
}

/** El usuario con el que leer el borrador: uno del panel, y solo si pide la vista previa. */
export function previewUser<T extends { collection?: string }>(
  user: T | null | undefined,
  previewRequested: boolean,
): T | null {
  return user && user.collection === 'users' && previewRequested ? user : null
}

/** Si la petición pide la vista previa (?vista-previa=1). */
export function wantsPreview(url: string | undefined): boolean {
  if (!url) return false
  try {
    return new URL(url, 'http://localhost').searchParams.get(PREVIEW_PARAM) === '1'
  } catch {
    return false
  }
}

const readPublished = (req: PayloadRequest, slug: string) =>
  unstable_cache(() => readChecklistDetails(req.payload, slug), ['checklist-details', slug], {
    tags: [docTag('checklists', slug), dataTag('checklists')],
    revalidate: CHECKLISTS_REVALIDATE,
  })()

export const checklistDetailsEndpoint: Endpoint = {
  path: '/:slug/details',
  method: 'get',
  handler: async (req) => {
    const slug = String(req.routeParams?.slug ?? '')
    const user = previewUser(req.user as User | null, wantsPreview(req.url))
    const details = user
      ? await readChecklistDetails(req.payload, slug, { preview: { user } })
      : await readPublished(req, slug)
    if (!details) return Response.json({ error: 'not found' }, { status: 404 })
    return checklistDetailsResponse(details, Boolean(user))
  },
}

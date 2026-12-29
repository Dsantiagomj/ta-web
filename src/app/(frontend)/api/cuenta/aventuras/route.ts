// GET /api/cuenta/aventuras?profile=<id>: por dónde va un personaje del miembro en cada checklist,
// para el Resumen de /cuenta cuando se cambia de personaje. El trabajo está en `adventures.ts`.
// Apagada sin MEMBERS_ENABLED=1.
import { readPublishedModels } from '@/endpoints/checklist-poster-progress'
import { handleAdventuresGet } from '@/lib/members/adventures'
import { sitePayload } from '@/lib/site/cached-read'

export const dynamic = 'force-dynamic'

export const GET = (request: Request): Promise<Response> =>
  handleAdventuresGet(request, async () => readPublishedModels(await sitePayload()))

// GET /api/equipo/checklists?p=<id>,<id>…: por dónde van los personajes del miembro Premium en cada
// checklist, para el mapa del equipo de /checklists. El trabajo está en `team-checklists.ts`.
// Apagada sin MEMBERS_ENABLED=1.
import { readPublishedModels } from '@/endpoints/checklist-poster-progress'
import { handleTeamChecklistsGet } from '@/lib/members/team-checklists'
import { sitePayload } from '@/lib/site/cached-read'

import { loadChecklistRoutes } from '../../../site-data'

export const dynamic = 'force-dynamic'

export const GET = (request: Request): Promise<Response> =>
  handleTeamChecklistsGet(request, {
    models: async () => readPublishedModels(await sitePayload()),
    routes: loadChecklistRoutes,
  })

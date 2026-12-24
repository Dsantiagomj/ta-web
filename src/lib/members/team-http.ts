// `GET /api/equipo?q=<id>,<id>…` (PREM-9): de cada personaje del miembro, cuáles de esas
// misiones tiene hechas. Solo Premium. Mismo orden de comprobaciones que el GET de
// /api/progress: cuentas encendidas (404), sesión (401), límite compartido de peticiones (429);
// luego Premium (403 `premium_required`) y los parámetros (400 `bad_request`). Nunca en caché.

import { reply } from '@/lib/http/reply'

import { SHARED_LIMIT } from './rate-limit'
import { memberRoute, type RouteDeps } from './route'
import { parseTeamQuery, readTeamProgress } from './team-progress'

const RULES = { limit: SHARED_LIMIT, premium: true }

export function handleTeamGet(request: Request, deps: RouteDeps = {}): Promise<Response> {
  return memberRoute(request, deps, RULES, async ({ db, memberId }) => {
    const ids = parseTeamQuery(new URL(request.url).searchParams.get('q'))
    if (!ids) return reply(400, { error: 'bad_request' })

    return reply(200, { profiles: await readTeamProgress(db, memberId, ids) })
  })
}

// `GET /api/equipo?q=<id>,<id>…` (PREM-9): de cada personaje del miembro, cuáles de esas
// misiones tiene hechas. Solo Premium. Mismo orden de comprobaciones que el GET de
// /api/progress: cuentas encendidas (404), sesión (401), límite compartido de peticiones (429);
// luego Premium (403 `premium_required`) y los parámetros (400 `bad_request`). Nunca en caché.

import { reply } from '@/lib/http/reply'

import { membersEnabled } from './flags'
import { replyToFailure } from './gone'
import { RATE_LIMIT_WINDOW_MS, takeRateLimit } from './progress'
import type { ProgressDeps } from './progress-http'
import { parseTeamQuery, readTeamProgress } from './team-progress'
import { getViewer, memberDb } from './viewer'

export async function handleTeamGet(request: Request, deps: ProgressDeps = {}): Promise<Response> {
  if (!membersEnabled(process.env)) return reply(404)
  try {
    const now = (deps.now ?? Date.now)()
    const db = deps.db ?? (await memberDb())
    const viewer = await getViewer(request.headers, { auth: deps.auth, db, now: new Date(now) })
    if (!viewer.signedIn) return reply(401)
    if (!(await takeRateLimit(db, viewer.memberId, now))) {
      return reply(
        429,
        { error: 'rate_limited' },
        { 'Retry-After': String(RATE_LIMIT_WINDOW_MS / 1000) },
      )
    }
    if (!viewer.premium) return reply(403, { error: 'premium_required' })

    const ids = parseTeamQuery(new URL(request.url).searchParams.get('q'))
    if (!ids) return reply(400, { error: 'bad_request' })

    return reply(200, { profiles: await readTeamProgress(db, viewer.memberId, ids) })
  } catch (error) {
    return replyToFailure(error, reply, request, deps)
  }
}

// `GET /api/equipo/checklists?p=<id>,<id>…`: por dónde va cada uno de esos personajes en cada
// checklist, para el mapa del equipo de /checklists. Solo Premium, como el resto de «Mi equipo»
// (team-http.ts). Con el mismo motor que el índice, sobre lo que guarda la cuenta; los modelos y los
// pasos de las checklists los da quien llama, que es de la app.
import { and, eq, inArray } from '@payloadcms/db-postgres/drizzle'

import { posterProgress, type PosterProgressModel } from '@/lib/checklists/poster-progress'
import type { ChecklistRoutes } from '@/lib/checklists/routes'
import { stepPlace } from '@/lib/checklists/step-place'
import { TEAM_SHOWN, type TeamMember, type TeamRow } from '@/lib/checklists/team'
import { reply } from '@/lib/http/reply'
import { fromEntries } from '@/lib/progress-sync/entries'

import { readEntries } from './progress'
import { SHARED_LIMIT } from './rate-limit'
import { memberRoute, type RouteDeps } from './route'
import { memberProfile } from './schema'

export interface TeamSources {
  models: () => Promise<PosterProgressModel[]>
  routes: () => Promise<ChecklistRoutes>
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

/** Los ids de `?p=`, sin repetidos y en su orden; `null` si hay uno que no lo es o no son de 1 a 8. */
export function parseTeamIds(p: string | null): string[] | null {
  const ids = [...new Set((p ?? '').split(',', TEAM_SHOWN + 1))]
  return ids.length <= TEAM_SHOWN && ids.every((id) => UUID.test(id)) ? ids : null
}

/** Las que ese personaje tiene empezadas, en el orden de `models`. */
export function teamRows(
  progress: ReturnType<typeof fromEntries>,
  models: readonly PosterProgressModel[],
  routes: ChecklistRoutes,
): TeamRow[] {
  return models.flatMap((model): TeamRow[] => {
    const { pct, next } = posterProgress(progress, model)
    if (!pct) return []
    const step = pct < 100 && next ? routes[model.slug]?.steps?.[next - 1] : undefined
    return [
      {
        slug: model.slug,
        pct,
        ...(step && { n: next, name: step.name, at: stepPlace(step) }),
      },
    ]
  })
}

export function handleTeamChecklistsGet(
  request: Request,
  sources: TeamSources,
  deps: RouteDeps = {},
): Promise<Response> {
  const ids = parseTeamIds(new URL(request.url).searchParams.get('p'))
  const invalid = ids ? null : 'bad_request'
  return memberRoute(
    request,
    deps,
    { limit: SHARED_LIMIT, premium: true, invalid },
    async ({ db, memberId }) => {
      // Los de otra cuenta no salen, ni se dice que existen.
      const own = await db
        .select({ id: memberProfile.id })
        .from(memberProfile)
        .where(and(eq(memberProfile.memberId, memberId), inArray(memberProfile.id, ids!)))
      const [models, routes] = await Promise.all([sources.models(), sources.routes()])
      const profiles: TeamMember[] = []
      // De uno en uno: son pocos, y así una petición no ocupa todas las conexiones.
      for (const id of ids!.filter((one) => own.some((profile) => profile.id === one))) {
        const progress = fromEntries(await readEntries(db, id))
        profiles.push({ id, checklists: teamRows(progress, models, routes) })
      }
      return reply(200, { profiles })
    },
  )
}

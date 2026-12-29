// GET /api/almanax/anio: los días que se saben, de hoy en adelante, para el buscador de bonus.
import { reply } from '@/lib/http/reply'
import { memberRoute, type RouteDeps } from '@/lib/members/route'

import { loadAlmanaxYear } from './queries'
import type { AlmanaxDay } from './types'

export type AlmanaxYearDeps = RouteDeps & { read?: () => Promise<AlmanaxDay[]> }

/** Solo con Premium vigente: sin sesión, 401; sin Premium, 403 y sin días. */
export function handleAlmanaxYear(request: Request, deps: AlmanaxYearDeps = {}): Promise<Response> {
  return memberRoute(request, deps, { premium: true }, async () =>
    reply(200, { days: await (deps.read ?? loadAlmanaxYear)() }),
  )
}

// GET /api/planificador (PREM-10): los datos del planificador solo para un miembro con Premium
// vigente, como notes-http para las notas.
import { reply } from '@/lib/http/reply'
import { memberRoute, type RouteDeps } from '@/lib/members/route'

import { readPlannerData } from './queries'
import type { PlannerData } from './types'

export type PlannerHttpDeps = RouteDeps & {
  /** De dónde salen los datos; por defecto la caché (readPlannerData). */
  read?: () => Promise<PlannerData>
}

/**
 * GET /api/planificador: los datos solo para un miembro con Premium vigente (la página los pide
 * con `fetch`). Cuentas apagadas, 404; sin sesión, 401; sin Premium, 403 y sin datos. Nada se
 * guarda en una caché de borde: la lectura de dentro sí está en la del servidor.
 */
export function handlePlannerGet(request: Request, deps: PlannerHttpDeps = {}): Promise<Response> {
  return memberRoute(request, deps, { premium: true }, async () =>
    reply(200, await (deps.read ?? readPlannerData)()),
  )
}

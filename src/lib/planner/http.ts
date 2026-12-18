// GET /api/planificador (PREM-10): los datos del planificador solo para un miembro con Premium
// vigente, como notes-http para las notas.
import { captureException } from '@sentry/nextjs'

import { membersEnabled } from '@/lib/members/flags'
import { getViewer, type Drizzle, type ViewerDeps } from '@/lib/members/viewer'

import { readPlannerData } from './queries'
import type { PlannerData } from './types'

export type PlannerHttpDeps = {
  auth?: ViewerDeps['auth']
  db?: Drizzle
  /** El reloj en ms, para las pruebas. */
  now?: () => number
  /** De dónde salen los datos; por defecto la caché (readPlannerData). */
  read?: () => Promise<PlannerData>
}

const NO_STORE = 'private, no-store'

const reply = (status: number, body?: unknown): Response =>
  body === undefined
    ? new Response(null, { status, headers: { 'Cache-Control': NO_STORE } })
    : Response.json(body, { status, headers: { 'Cache-Control': NO_STORE } })

/**
 * GET /api/planificador: los datos solo para un miembro con Premium vigente (la página los pide
 * con `fetch`). Cuentas apagadas, 404; sin sesión, 401; sin Premium, 403 y sin datos. Nada se
 * guarda en una caché de borde: la lectura de dentro sí está en la del servidor.
 */
export async function handlePlannerGet(
  request: Request,
  deps: PlannerHttpDeps = {},
): Promise<Response> {
  if (!membersEnabled(process.env)) return reply(404)
  try {
    const viewer = await getViewer(request.headers, {
      auth: deps.auth,
      db: deps.db,
      now: new Date((deps.now ?? Date.now)()),
    })
    if (!viewer.signedIn) return reply(401)
    if (!viewer.premium) return reply(403, { error: 'premium_required' })
    return reply(200, await (deps.read ?? readPlannerData)())
  } catch (error) {
    captureException(error)
    return reply(500)
  }
}

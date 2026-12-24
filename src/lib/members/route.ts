// Lo que cada ruta de miembros mira antes de atender, de lo más barato a lo más caro: cuentas
// encendidas (404), Origin si escribe (403), los parámetros de la dirección (400), sesión (401),
// límite de peticiones (429) y Premium (403). Un fallo de dentro contesta lo que diga gone.ts.
// Ninguna respuesta se guarda en una caché.
import { originIsOurs } from '@/lib/http/origin'
import { reply } from '@/lib/http/reply'

import { membersEnabled } from './flags'
import { replyToFailure } from './gone'
import { overLimit, type MemberLimit } from './rate-limit'
import { getViewer, memberDb, type Drizzle, type Viewer, type ViewerDeps } from './viewer'

type Env = Record<string, string | undefined>

/** Lo que las pruebas ponen en lugar de la app. */
export type RouteDeps = {
  auth?: ViewerDeps['auth']
  db?: Drizzle
  /** El reloj en ms. */
  now?: () => number
  /** Variables que ganan a las del proceso. */
  env?: Env
}

/** Qué pide la ruta. Lo que no dice, no se mira. */
export type RouteRules = {
  /** El interruptor, si no es el de las cuentas: apagado, la ruta no existe. */
  enabled?: (env: Env) => boolean
  /** Escribe: solo vale con el Origin del sitio. */
  origin?: boolean
  /** El error de los parámetros de la dirección, si están mal: se contesta sin leer la sesión. */
  invalid?: string | null
  /** La sesión se mira en la base, sin fiarse de la caché de la cookie. */
  freshSession?: boolean
  /** Lo que se contesta sin sesión, si no es un 401 a secas. */
  signedOut?: () => Response
  /** El contador del miembro que gasta cada petición. */
  limit?: MemberLimit
  /** Solo con Premium vigente. */
  premium?: boolean
}

export type RouteContext = {
  db: Drizzle
  viewer: Extract<Viewer, { signedIn: true }>
  memberId: string
  premium: boolean
  now: number
  /** La hora de verdad en cada momento: una escritura la mira con sus cerrojos ya puestos. */
  clock: () => number
  env: Env
}

/** Comprueba lo que piden las reglas y atiende con `run`, o contesta por qué no. */
export async function memberRoute(
  request: Request,
  deps: RouteDeps,
  {
    enabled = membersEnabled,
    origin,
    invalid,
    freshSession,
    signedOut,
    limit,
    premium,
  }: RouteRules,
  run: (context: RouteContext) => Promise<Response>,
): Promise<Response> {
  const env = deps.env ? { ...process.env, ...deps.env } : process.env
  if (!enabled(env)) return reply(404)
  try {
    if (origin && !originIsOurs(request, env)) return reply(403)
    if (invalid) return reply(400, { error: invalid })
    const clock = deps.now ?? Date.now
    const now = clock()
    const db = deps.db ?? (await memberDb())
    const viewer = await getViewer(request.headers, {
      auth: deps.auth,
      db,
      now: new Date(now),
      fresh: freshSession,
    })
    if (!viewer.signedIn) return signedOut?.() ?? reply(401)
    const refused = limit && (await overLimit(db, viewer.memberId, limit, now))
    if (refused) return refused
    if (premium && !viewer.premium) return reply(403, { error: 'premium_required' })
    return await run({
      db,
      viewer,
      memberId: viewer.memberId,
      premium: viewer.premium,
      now,
      clock,
      env,
    })
  } catch (error) {
    return replyToFailure(error, reply, request, deps)
  }
}

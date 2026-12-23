// Lo común a las rutas del tablero (/api/tablero) y de los intercambios (/api/intercambios): las
// respuestas, lo que se mira antes de nada y la limpieza de lo viejo.
import { captureException } from '@sentry/nextjs'

import { originIsOurs } from '@/lib/comments/http'
import { replyToFailure } from '@/lib/members/gone'
import {
  getViewer,
  memberDb,
  type Drizzle,
  type Viewer,
  type ViewerDeps,
} from '@/lib/members/viewer'

type Env = Record<string, string | undefined>

export type RouteDeps = {
  auth?: ViewerDeps['auth']
  db?: Drizzle
  /** El reloj en ms, para las pruebas. */
  now?: () => number
  env?: Env
}

export type RouteContext = {
  db: Drizzle
  viewer: Extract<Viewer, { signedIn: true }>
  now: number
  /** La hora de verdad en cada momento: una escritura la mira con sus cerrojos ya puestos. */
  clock: () => number
}

/** Una respuesta que no se guarda en ninguna caché. */
export function reply(
  status: number,
  body?: unknown,
  extra: Record<string, string> = {},
): Response {
  const headers = { 'Cache-Control': 'private, no-store', ...extra }
  return body === undefined
    ? new Response(null, { status, headers })
    : Response.json(body, { status, headers })
}
export const badRequest = () => reply(400, { error: 'bad_request' })
export const notFound = () => reply(404, { error: 'not_found' })
export const rateLimited = (windowMs: number) =>
  reply(429, { error: 'rate_limited' }, { 'Retry-After': String(Math.ceil(windowMs / 1000)) })

const SWEEP_EVERY_MS = 60 * 60_000

/**
 * La limpieza de lo viejo va con el uso, como mucho una vez por hora y proceso: así lo que toca
 * borrar se borra aunque nadie publique, sin un servicio aparte. Si falla, no estropea la petición.
 */
export function sweeper(
  operation: string,
  sweep: (db: Drizzle, now: number) => Promise<unknown>,
): (db: Drizzle, now: number) => Promise<void> {
  let next = 0
  return async (db, now) => {
    if (now < next) return
    next = now + SWEEP_EVERY_MS
    try {
      await sweep(db, now)
    } catch (error) {
      captureException(error, { tags: { operation } })
    }
  }
}

/**
 * Lo que se mira antes de atender: interruptor (404), Origin en las escrituras (403) y sesión (401).
 * Después, la limpieza y `run`; un fallo tiene su respuesta.
 */
export async function memberRoute(
  request: Request,
  deps: RouteDeps,
  {
    enabled,
    sweepNowAndThen,
  }: { enabled: (env: Env) => boolean; sweepNowAndThen: ReturnType<typeof sweeper> },
  run: (context: RouteContext) => Promise<Response>,
): Promise<Response> {
  const env = deps.env ?? process.env
  if (!enabled(env)) return reply(404)
  try {
    if (request.method !== 'GET' && !originIsOurs(request, env)) return reply(403)
    const db = deps.db ?? (await memberDb())
    const clock = deps.now ?? Date.now
    const now = clock()
    const viewer = await getViewer(request.headers, { auth: deps.auth, db, now: new Date(now) })
    if (!viewer.signedIn) return reply(401)
    await sweepNowAndThen(db, now)
    return await run({ db, viewer, now, clock })
  } catch (error) {
    return replyToFailure(error, reply, request, deps)
  }
}

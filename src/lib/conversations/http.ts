// Lo común a las rutas del tablero (/api/tablero) y de los intercambios (/api/intercambios): lo que
// contestan cuando algo no vale o no está, y la limpieza de lo viejo.
import { captureException } from '@sentry/nextjs'

import { reply } from '@/lib/http/reply'
import {
  memberRoute,
  type RouteContext,
  type RouteDeps,
  type RouteRules,
} from '@/lib/members/route'
import type { Drizzle } from '@/lib/members/viewer'

export const badRequest = () => reply(400, { error: 'bad_request' })
export const notFound = () => reply(404, { error: 'not_found' })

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

/** Una ruta de miembros con su interruptor, que al atender hace antes la limpieza si toca. */
export const conversationRoute = (
  request: Request,
  deps: RouteDeps,
  {
    enabled,
    sweepNowAndThen,
  }: Required<Pick<RouteRules, 'enabled'>> & { sweepNowAndThen: ReturnType<typeof sweeper> },
  run: (context: RouteContext) => Promise<Response>,
): Promise<Response> =>
  memberRoute(request, deps, { enabled, origin: request.method !== 'GET' }, async (context) => {
    await sweepNowAndThen(context.db, context.now)
    return run(context)
  })

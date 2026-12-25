// Lo común a las rutas del tablero (/api/tablero) y de los intercambios (/api/intercambios): lo que
// contestan cuando algo no vale o no está, y cuándo hacen la limpieza de lo viejo.
import { reply } from '@/lib/http/reply'
import {
  memberRoute,
  type RouteContext,
  type RouteDeps,
  type RouteRules,
} from '@/lib/members/route'
import type { sweeper } from '@/lib/members/sweeper'

export const badRequest = () => reply(400, { error: 'bad_request' })
export const notFound = () => reply(404, { error: 'not_found' })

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

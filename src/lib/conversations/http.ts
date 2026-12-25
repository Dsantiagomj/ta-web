// Lo común a las rutas del tablero (/api/tablero) y de los intercambios (/api/intercambios): lo que
// contestan cuando algo no vale o no está, y cuándo hacen la limpieza de lo viejo.
import { readJson } from '@/lib/comments/http'
import { reply } from '@/lib/http/reply'
import {
  memberRoute,
  type RouteContext,
  type RouteDeps,
  type RouteRules,
} from '@/lib/members/route'
import type { sweeper } from '@/lib/members/sweeper'

import { parseUntil } from './rules'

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

/** Reportar o bloquear: hecho (sin decir si ya lo estaba), nada que hacerse a uno mismo, o nadie. */
export const settled = (result: 'ok' | 'own' | 'not_found') =>
  result === 'ok' ? reply(204) : result === 'own' ? reply(403, { error: 'own' }) : notFound()

/** Si ya se pidió demasiado, lo que se contesta. */
type Spend = () => Promise<Response | null>

/** `{ until }`: leída hasta ese momento, el de lo último que se enseñó. */
export async function readSeen(
  request: Request,
  spend: Spend,
  markRead: (until: number) => Promise<boolean>,
): Promise<Response> {
  const fields = await readJson(request, ['until'])
  if (fields instanceof Response) return fields
  const until = parseUntil(fields.until)
  if (until === null) return badRequest()
  const refused = await spend()
  if (refused) return refused
  return (await markRead(until)) ? reply(204) : notFound()
}

/**
 * `{ reason, [part]? }`: un reporte de la conversación o, con `part`, de una cosa escrita en ella.
 * Repetirlo no cuenta dos veces y responde igual.
 */
export async function readReport<Reason extends string>(
  request: Request,
  { part, isReason }: { part: string; isReason: (value: unknown) => value is Reason },
  spend: Spend,
  report: (reason: Reason, part: string | undefined) => Promise<'ok' | 'own' | 'not_found'>,
): Promise<Response> {
  const fields = await readJson(request, ['reason', part])
  if (fields instanceof Response) return fields
  const { reason, [part]: about } = fields
  if (!isReason(reason) || (about !== undefined && typeof about !== 'string')) return badRequest()
  const refused = await spend()
  if (refused) return refused
  return settled(await report(reason, about))
}

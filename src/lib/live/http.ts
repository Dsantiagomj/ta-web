// GET /api/en-vivo: la conexión por la que el servidor le dice a una pestaña con sesión que algo
// cambió (Server-Sent Events; hub.ts). Solo la abre el navegador con el tablero encendido
// (components/board/live.ts), y nunca lleva contenido: qué cambió, y se pide por su ruta.
import { and, eq, gt, sql } from '@payloadcms/db-postgres/drizzle'

import { boardEnabled } from '@/lib/board/flag'
import { blockedByPanel } from '@/lib/comments/store'
import { getMemberAuth } from '@/lib/members/auth'
import { replyToFailure } from '@/lib/members/gone'
import { memberBlock, memberSession } from '@/lib/members/schema'
import { memberDb, type Drizzle } from '@/lib/members/viewer'

import { liveEnabled } from './flag'
import { openStream } from './hub'

type Env = Record<string, string | undefined>

export type LiveDeps = {
  auth?: {
    api: {
      getSession(context: {
        headers: Headers
      }): Promise<{ session: { id: string }; user: { id: string } } | null>
    }
  }
  db?: Drizzle
  env?: Env
}

// `no-transform`: ni Next ni un proxy lo comprimen, que lo guardaría hasta tener un bloque entero.
// `X-Accel-Buffering`: lo mismo, para los proxies que lo miran.
const HEADERS = {
  'Content-Type': 'text/event-stream; charset=utf-8',
  'Cache-Control': 'private, no-store, no-transform',
  'X-Accel-Buffering': 'no',
}

const reply = (status: number, headers: Record<string, string> = {}) =>
  new Response(null, { status, headers: { 'Cache-Control': 'private, no-store', ...headers } })

/** La sesión sigue en la base, y nadie bloqueó la cuenta en el panel. */
async function stillIn(db: Drizzle, sessionId: string, memberId: string): Promise<boolean> {
  const [found] = await db
    .select({ id: memberSession.id })
    .from(memberSession)
    .where(
      and(
        eq(memberSession.id, sessionId),
        eq(memberSession.userId, memberId),
        gt(memberSession.expiresAt, new Date()),
        sql`not exists (select 1 from ${memberBlock} where ${memberBlock.memberId} = ${memberSession.userId})`,
        sql`not ${blockedByPanel(memberSession.userId)}`,
      ),
    )
  return Boolean(found)
}

export async function handleLive(request: Request, deps: LiveDeps = {}): Promise<Response> {
  const env = deps.env ?? process.env
  if (!boardEnabled(env)) return reply(404)
  // Apagado a propósito: con un 204 un `EventSource` no vuelve a intentarlo solo.
  if (!liveEnabled(env)) return reply(204)
  let opened: ReturnType<typeof openStream> = null
  try {
    const auth = deps.auth ?? (await getMemberAuth())
    const session = await auth.api.getSession({ headers: request.headers })
    if (!session) return reply(401)
    const db = deps.db ?? (await memberDb())
    const [sessionId, memberId] = [session.session.id, session.user.id]
    opened = openStream({ memberId, sessionId })
    if (!opened) return reply(503, { 'Retry-After': '60' })
    const { stream, admit, close } = opened
    // Después de apuntarla, y en la base: la cookie da por buena una sesión cerrada unos minutos más,
    // y una que se cierra ahora mismo la ve esta consulta o la corta `endSession`.
    if (!(await stillIn(db, sessionId, memberId))) {
      close()
      return reply(401)
    }
    admit()
    // El navegador se fue: Next cancela el flujo, pero no si aún no había empezado a mandarlo.
    if (request.signal.aborted) close()
    else request.signal.addEventListener('abort', close, { once: true })
    return new Response(stream, { headers: HEADERS })
  } catch (error) {
    opened?.close()
    return replyToFailure(error, reply, request, deps)
  }
}

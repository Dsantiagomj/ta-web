// GET /api/en-vivo: la conexión por la que el servidor le dice a una pestaña con sesión que algo
// cambió (Server-Sent Events; hub.ts). Solo la abre el navegador con el tablero encendido
// (components/board/live.ts), y nunca lleva contenido: qué cambió, y se pide por su ruta.
import { and, eq, gt } from '@payloadcms/db-postgres/drizzle'
import { captureMessage } from '@sentry/nextjs'

import { boardEnabled } from '@/lib/board/flag'
import { barredByPanel } from '@/lib/comments/store'
import { getMemberAuth } from '@/lib/members/auth'
import { replyToFailure } from '@/lib/members/gone'
import { memberSession } from '@/lib/members/schema'
import { memberDb, type Drizzle } from '@/lib/members/viewer'

import { liveEnabled } from './flag'
import { connectionCount, MAX_TOTAL, openStream } from './hub'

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

/** La sesión, mirada en la base: si sigue abierta, y si a su cuenta la bloquearon en el panel. */
async function sessionNow(
  db: Drizzle,
  sessionId: string,
  memberId: string,
): Promise<{ blocked: boolean } | undefined> {
  const [found] = await db
    .select({ blocked: barredByPanel(memberSession.userId) })
    .from(memberSession)
    .where(
      and(
        eq(memberSession.id, sessionId),
        eq(memberSession.userId, memberId),
        gt(memberSession.expiresAt, new Date()),
      ),
    )
  return found
}

const FULL_AGAIN_MS = 60 * 60_000
let toldFullAt = 0
/** Quien se queda fuera no lo nota: su página se pone al día al recargar. Una vez por hora basta. */
function tellFull(): void {
  if (connectionCount() < MAX_TOTAL || Date.now() - toldFullAt < FULL_AGAIN_MS) return
  toldFullAt = Date.now()
  captureMessage('Avisos en vivo: el servidor está lleno', {
    level: 'warning',
    extra: { connections: MAX_TOTAL },
  })
}

export async function handleLive(request: Request, deps: LiveDeps = {}): Promise<Response> {
  const env = deps.env ?? process.env
  if (!boardEnabled(env)) return reply(404)
  // Apagado a propósito: con un 204 un `EventSource` no vuelve a intentarlo solo.
  if (!liveEnabled(env)) return reply(204)
  let opened: ReturnType<typeof openStream> = null
  try {
    // Sin `getViewer`, que no dice qué sesión es: hace falta para cortarla cuando acabe. De la cookie
    // solo sale eso; quien decide si entra es `sessionNow`.
    const auth = deps.auth ?? (await getMemberAuth())
    const session = await auth.api.getSession({ headers: request.headers })
    if (!session) return reply(401)
    const db = deps.db ?? (await memberDb())
    const [sessionId, memberId] = [session.session.id, session.user.id]
    opened = openStream({ memberId, sessionId })
    if (!opened) {
      tellFull()
      return reply(503, { 'Retry-After': '60' })
    }
    const { stream, admit, close } = opened
    // Después de apuntarla, y en la base: la cookie da por buena una sesión cerrada unos minutos más,
    // y una que se cierra ahora mismo la ve esta consulta o la corta `endSession`.
    const now = await sessionNow(db, sessionId, memberId)
    if (!now || now.blocked) {
      close()
      return reply(now ? 204 : 401)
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

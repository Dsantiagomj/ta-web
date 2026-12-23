// La cuenta que se borra mientras una petición suya sigue en marcha. La sesión ya se leyó, pero al
// escribir no hay miembro: la respuesta es el mismo 401 que recibirá la petición siguiente, y no
// un error del sitio.
import { eq } from '@payloadcms/db-postgres/drizzle'
import { captureException } from '@sentry/nextjs'

import { getMemberAuth } from './auth'
import { member } from './schema'
import { memberDb, type Drizzle } from './viewer'

/** El miembro de la petición ya no existe. */
export class MemberGoneError extends Error {
  constructor() {
    super('El miembro no existe')
    this.name = 'MemberGoneError'
  }
}

// Las claves foráneas hacia `member` y hacia `member_profile`, que se borra con él. Drizzle las
// nombra `<tabla>_<columna>_<tabla destino>_<columna destino>_fk`.
const MEMBER_FK = /_(member|member_profile)_id_fk$/

/** Si el fallo es el de escribir algo de un miembro, o de su personaje, que no está. */
function looksGone(error: unknown): boolean {
  for (let current = error; typeof current === 'object' && current !== null;) {
    if (current instanceof MemberGoneError) return true
    const { code, constraint, cause } = current as {
      code?: unknown
      constraint?: unknown
      cause?: unknown
    }
    if (code === '23503') return typeof constraint === 'string' && MEMBER_FK.test(constraint)
    current = cause
  }
  return false
}

/** Lo que hace falta para volver a mirar la cuenta: la sesión de la petición y la base. */
type AccountReader = {
  auth?: {
    api: { getSession(context: { headers: Headers }): Promise<{ user: { id: string } } | null> }
  }
  db?: Drizzle
}

/** Si la cuenta de la petición sigue en su sitio. */
async function accountStands(request: Request, deps: AccountReader): Promise<boolean> {
  const auth = deps.auth ?? (await getMemberAuth())
  const session = await auth.api.getSession({ headers: request.headers })
  if (!session) return false
  const db = deps.db ?? (await memberDb())
  const found = await db
    .select({ id: member.id })
    .from(member)
    .where(eq(member.id, session.user.id))
  return found.length > 0
}

/**
 * La respuesta a un fallo dentro de una ruta de miembros: 401 si la cuenta de la petición ya no
 * está, y si no 500 y Sentry. Se mira la cuenta: con ella en su sitio, el mismo fallo es un defecto
 * del sitio (escribir con un id equivocado), y un 401 lo escondería.
 */
export async function replyToFailure(
  error: unknown,
  reply: (status: number) => Response,
  request: Request,
  deps: AccountReader,
): Promise<Response> {
  if (looksGone(error)) {
    try {
      if (!(await accountStands(request, deps))) return reply(401)
    } catch (failure) {
      captureException(failure)
    }
  }
  captureException(error)
  return reply(500)
}

// La cuenta que se borra mientras una petición suya sigue en marcha. La sesión ya se leyó, pero al
// escribir no hay miembro: la respuesta es el mismo 401 que recibirá la petición siguiente, y no
// un error del sitio.
import { captureException } from '@sentry/nextjs'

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

/** Si el fallo es que el miembro, o su personaje con él, se borró durante la petición. */
export function memberGone(error: unknown): boolean {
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

/** La respuesta a un fallo dentro de una ruta de miembros: 401 sin cuenta, y si no 500 y Sentry. */
export function replyToFailure(error: unknown, reply: (status: number) => Response): Response {
  if (memberGone(error)) return reply(401)
  captureException(error)
  return reply(500)
}

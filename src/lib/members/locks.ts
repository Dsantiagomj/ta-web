// El orden de los bloqueos de una cuenta. Eliminarla bloquea al miembro, después sus personajes y
// al final lo demás; quien escribe algo suyo lo sigue también. Con el orden contrario cada
// transacción esperaría a la otra y Postgres cancelaría una, a veces el borrado de la cuenta.
import { eq } from '@payloadcms/db-postgres/drizzle'

import { member } from './schema'
import type { Drizzle } from './viewer'

/**
 * Retiene al miembro hasta el final de la transacción y dice si existe. Va antes de tocar lo suyo.
 * Es lo mismo que pide la clave foránea de una fila nueva: no frena a quien escribe otra cosa de
 * la misma cuenta, solo a quien la elimina.
 */
export async function holdMember(tx: Pick<Drizzle, 'select'>, memberId: string): Promise<boolean> {
  const [found] = await tx
    .select({ id: member.id })
    .from(member)
    .where(eq(member.id, memberId))
    .for('key share')
  return found !== undefined
}

/** Si Postgres canceló la transacción porque otra y ella se esperaban (40P01). */
function isDeadlock(error: unknown): boolean {
  for (let current = error; typeof current === 'object' && current !== null;) {
    const { code, cause } = current as { code?: unknown; cause?: unknown }
    if (code === '40P01') return true
    current = cause
  }
  return false
}

const DEADLOCK_ATTEMPTS = 5

/**
 * Repite una transacción que Postgres canceló por un interbloqueo: no llegó a guardar nada. Para
 * los borrados que arrastran filas de varias cuentas, cuyo orden no se puede fijar aquí.
 */
export async function retryDeadlocks<T>(transaction: () => Promise<T>): Promise<T> {
  for (let left = DEADLOCK_ATTEMPTS - 1; ; left -= 1) {
    try {
      return await transaction()
    } catch (error) {
      if (left === 0 || !isDeadlock(error)) throw error
    }
  }
}

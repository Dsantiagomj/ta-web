// SESS-1: cuántos dispositivos (sesiones abiertas) tiene una cuenta gratis. Al entrar en uno
// más, se cierran los más viejos: gana el último, nunca se rechaza la entrada. Premium no tiene
// límite. Lo llama el gancho `session.create.after` de auth.ts.
import { and, desc, eq, gt, notInArray, sql } from '@payloadcms/db-postgres/drizzle'
import { captureException } from '@sentry/nextjs'

import { endSession } from '../live/hub'
import { recordClosedSessions } from './closed-sessions'
import { isPremium } from './entitlements'
import { holdMember } from './locks'
import { memberEntitlement, memberSession } from './schema'
import type { Drizzle } from './viewer'

export { DEFAULT_FREE_SESSIONS, freeSessionLimit } from './session-limit-config'

/**
 * Deja a un miembro sin Premium con sus `limit` sesiones vivas más nuevas y borra las demás
 * (las caducadas también). Devuelve cuántas borró. Va la más nueva primero; a igual hora, la
 * que se acaba de abrir. Los recortes de un mismo miembro se turnan (un cerrojo por miembro
 * dentro de la transacción): sin él, dos entradas a la misma hora borrarían cada una la sesión
 * de la otra y el miembro se quedaría sin ninguna. La caché de la cookie deja vivir la sesión
 * cerrada 5 minutos como mucho. Las que seguían vivas quedan apuntadas como cerradas por el
 * límite (closed-sessions.ts), para que /entrar lo cuente en ese navegador; las caducadas no.
 */
export async function trimFreeSessions(
  db: Drizzle,
  {
    memberId,
    currentId,
    limit,
    now,
  }: { memberId: string; currentId: string; limit: number; now: Date },
): Promise<number> {
  const rights = await db
    .select({
      status: memberEntitlement.status,
      currentPeriodEnd: memberEntitlement.currentPeriodEnd,
    })
    .from(memberEntitlement)
    .where(eq(memberEntitlement.memberId, memberId))
  if (isPremium(rights, now)) return 0

  const closed = await db.transaction(async (tx) => {
    // Antes que sus sesiones (locks.ts). Con la cuenta ya eliminada no queda ninguna.
    if (!(await holdMember(tx, memberId))) return []
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${`member-sessions:${memberId}`}))`)
    const newest = tx
      .select({ id: memberSession.id })
      .from(memberSession)
      .where(and(eq(memberSession.userId, memberId), gt(memberSession.expiresAt, now)))
      .orderBy(
        desc(memberSession.createdAt),
        desc(sql`${memberSession.id} = ${currentId}`),
        desc(memberSession.id),
      )
      .limit(limit)
    const closed = await tx
      .delete(memberSession)
      .where(and(eq(memberSession.userId, memberId), notInArray(memberSession.id, newest)))
      .returning({
        id: memberSession.id,
        token: memberSession.token,
        expiresAt: memberSession.expiresAt,
      })
    // El motivo solo sirve para el aviso de /entrar: va en un savepoint, y si falla se pierde el
    // aviso, nunca el límite (el borrado de arriba se confirma igual).
    try {
      await tx.transaction((savepoint) =>
        recordClosedSessions(savepoint, {
          memberId,
          tokens: closed.filter((row) => row.expiresAt > now).map((row) => row.token),
          now,
        }),
      )
    } catch (error) {
      captureException(error, { tags: { operation: 'closed-session-record' } })
    }
    return closed
  })
  for (const { id } of closed) endSession(id)
  return closed.length
}

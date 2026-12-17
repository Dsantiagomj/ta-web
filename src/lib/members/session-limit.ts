// SESS-1: cuántos dispositivos (sesiones abiertas) tiene una cuenta gratis. Al entrar en uno
// más, se cierran los más viejos: gana el último, nunca se rechaza la entrada. Premium no tiene
// límite. Lo llama el gancho `session.create.after` de auth.ts.
import { and, desc, eq, gt, notInArray, sql } from '@payloadcms/db-postgres/drizzle'

import { isPremium } from './entitlements'
import { memberEntitlement, memberSession } from './schema'
import type { Drizzle } from './viewer'

type Env = Record<string, string | undefined>

/** Mientras no haya cobros, 2; con los cobros, `MEMBERS_FREE_SESSIONS=1`. */
export const DEFAULT_FREE_SESSIONS = 2

/** `MEMBERS_FREE_SESSIONS`, un entero de 1 en adelante; si no, 2. */
export function freeSessionLimit(env: Env): number {
  const raw = env.MEMBERS_FREE_SESSIONS?.trim()
  if (!raw || !/^\d+$/.test(raw) || Number(raw) < 1) return DEFAULT_FREE_SESSIONS
  return Number(raw)
}

/**
 * Deja a un miembro sin Premium con sus `limit` sesiones vivas más nuevas y borra las demás
 * (las caducadas también). Devuelve cuántas borró. Va la más nueva primero; a igual hora, la
 * que se acaba de abrir. Los recortes de un mismo miembro se turnan (un cerrojo por miembro
 * dentro de la transacción): sin él, dos entradas a la misma hora borrarían cada una la sesión
 * de la otra y el miembro se quedaría sin ninguna. La caché de la cookie deja vivir la sesión
 * cerrada 5 minutos como mucho.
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

  return db.transaction(async (tx) => {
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
      .returning({ id: memberSession.id })
    return closed.length
  })
}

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
 * (las caducadas también). Devuelve cuántas borró. El orden es fijo (la más nueva primero; a
 * igual hora, la que se acaba de abrir), así que dos entradas a la vez llegan al mismo
 * resultado. La caché de la cookie deja vivir la sesión cerrada 5 minutos como mucho.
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

  const newest = db
    .select({ id: memberSession.id })
    .from(memberSession)
    .where(and(eq(memberSession.userId, memberId), gt(memberSession.expiresAt, now)))
    .orderBy(
      desc(memberSession.createdAt),
      desc(sql`${memberSession.id} = ${currentId}`),
      desc(memberSession.id),
    )
    .limit(limit)
  const closed = await db
    .delete(memberSession)
    .where(and(eq(memberSession.userId, memberId), notInArray(memberSession.id, newest)))
    .returning({ id: memberSession.id })
  return closed.length
}

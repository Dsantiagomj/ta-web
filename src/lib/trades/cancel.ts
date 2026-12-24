// Cancelar lo que un miembro tenga en marcha cuando ya no puede seguir: un bloqueo entre las dos
// personas, o uno del panel. Las almas que estaban reservadas vuelven a ofrecerse. Va aparte de
// offers.ts porque lo llaman los bloqueos de los comentarios, del tablero y de las cuentas.
import { and, eq, gt, inArray, or } from '@payloadcms/db-postgres/drizzle'

import { memberProfile, memberTrade } from '@/lib/members/schema'
import type { Drizzle } from '@/lib/members/viewer'

/**
 * Con el bloqueo ya guardado en la misma transacción. Toma los personajes antes que los intercambios,
 * como todo lo de offers.ts: una oferta a medias termina antes, y se cancela, o encuentra el bloqueo.
 * No deja ningún paso en la conversación: a nadie se le dice que hubo un bloqueo.
 */
export async function cancelTrades(
  tx: Drizzle,
  memberId: string,
  now: number,
  withMember?: string,
): Promise<void> {
  const people = withMember === undefined ? [memberId] : [memberId, withMember]
  await tx
    .select({ id: memberProfile.id })
    .from(memberProfile)
    .where(inArray(memberProfile.memberId, people))
    .orderBy(memberProfile.id)
    .for('no key update')
  const { fromMemberId, toMemberId } = memberTrade
  const between = (one: string, other: string | undefined) =>
    or(
      and(eq(fromMemberId, one), other === undefined ? undefined : eq(toMemberId, other)),
      and(eq(toMemberId, one), other === undefined ? undefined : eq(fromMemberId, other)),
    )
  const at = new Date(now)
  // De uno en uno y en orden: dos bloqueos a la vez no se esperan el uno al otro.
  const trades = await tx
    .select({ id: memberTrade.id })
    .from(memberTrade)
    .where(
      and(
        between(memberId, withMember),
        inArray(memberTrade.status, ['open', 'accepted']),
        gt(memberTrade.expiresAt, at),
      ),
    )
    .orderBy(memberTrade.id)
    .for('update')
  if (trades.length === 0) return
  await tx
    .update(memberTrade)
    .set({ status: 'cancelled', closedAt: at })
    .where(
      inArray(
        memberTrade.id,
        trades.map((trade) => trade.id),
      ),
    )
}

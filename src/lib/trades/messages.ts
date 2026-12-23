// La conversación de un intercambio (C2): escribir y marcar como leída. Los cerrojos van en el orden
// de offers.ts, sin los personajes: un mensaje no toca las almas de nadie.
import { and, eq, or, sql } from '@payloadcms/db-postgres/drizzle'

import { isBlocked, lockMemberComments } from '@/lib/comments/store'
import { readUntil } from '@/lib/conversations/store'
import { takeLimit } from '@/lib/members/account-http'
import { MemberGoneError } from '@/lib/members/gone'
import { holdMember } from '@/lib/members/locks'
import { isUuid } from '@/lib/members/page-cursor'
import { memberTrade, memberTradeEvent } from '@/lib/members/schema'
import type { Drizzle } from '@/lib/members/viewer'

import { mineAt } from './mine'
import type { OfferOutcome } from './offers'
import { isTalking, TRADE_LIMITS, tradeMessagesKey, tradeState } from './rules'

/**
 * Escribe en la conversación. Se habla mientras el intercambio sigue en marcha y, si una persona dice
 * que no se hizo, los 7 días en que aún se lee: es cuando más falta hace.
 */
export function sendMessage(
  db: Drizzle,
  memberId: string,
  id: string,
  body: string,
  clock: () => number,
): Promise<OfferOutcome> {
  if (!isUuid(id)) return Promise.resolve({ ok: false, error: 'not_found' })
  return db.transaction(async (tx): Promise<OfferOutcome> => {
    if (!(await holdMember(tx, memberId))) throw new MemberGoneError()
    await lockMemberComments(tx, memberId)
    if (await isBlocked(tx, memberId)) return { ok: false, error: 'blocked' }
    // Quién puede verlo se pregunta después, en otra consulta: la que espera al cerrojo no ve un
    // bloqueo que se guardó mientras esperaba.
    await tx
      .select({ id: memberTrade.id })
      .from(memberTrade)
      .where(
        and(
          eq(memberTrade.id, id),
          or(eq(memberTrade.fromMemberId, memberId), eq(memberTrade.toMemberId, memberId)),
        ),
      )
      .for('update')
    const now = clock()
    const at = new Date(now)
    const [trade] = await tx
      .select()
      .from(memberTrade)
      .where(and(eq(memberTrade.id, id), mineAt(memberId, at)))
    if (!trade) return { ok: false, error: 'not_found' }
    if (!isTalking(tradeState(trade, now))) return { ok: false, error: 'closed' }
    if (!(await takeLimit(tx, tradeMessagesKey(memberId), TRADE_LIMITS.message, now))) {
      return { ok: false, error: 'message_limit' }
    }
    await tx.insert(memberTradeEvent).values({
      tradeId: id,
      memberId,
      kind: 'message',
      round: trade.round,
      body,
      createdAt: at,
    })
    return { ok: true, id }
  })
}

/**
 * Marca lo suyo como leído hasta un momento (`readUntil`). Uno que no puede leer responde como uno
 * inventado (`false`).
 */
export async function markRead(
  db: Drizzle,
  memberId: string,
  id: string,
  until: number,
  now: number,
): Promise<boolean> {
  if (!isUuid(id)) return false
  const { fromMemberId, fromReadAt, toReadAt } = memberTrade
  const startedByMe = sql`${fromMemberId} = ${memberId}`
  const changed = await db
    .update(memberTrade)
    .set({
      fromReadAt: sql`case when ${startedByMe} then ${readUntil(fromReadAt, until, now)} else ${fromReadAt} end`,
      toReadAt: sql`case when ${startedByMe} then ${toReadAt} else ${readUntil(toReadAt, until, now)} end`,
    })
    .where(and(eq(memberTrade.id, id), mineAt(memberId, new Date(now))))
    .returning({ id: memberTrade.id })
  return changed.length > 0
}

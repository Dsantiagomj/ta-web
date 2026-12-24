// Reportar a la otra persona de un intercambio, o un mensaje suyo (C2). Los cerrojos van en el orden
// de offers.ts, la cuenta y el intercambio. Quien está bloqueado por el panel también puede reportar,
// como en los comentarios y en el tablero. Bloquear a alguien es lo mismo en todas partes: lo hace
// `mutePerson` (src/lib/board/safety.ts).
import { and, eq, isNotNull, isNull, or, sql } from '@payloadcms/db-postgres/drizzle'

import { blockedByPanel } from '@/lib/comments/store'
import { MemberGoneError } from '@/lib/members/gone'
import { holdMember } from '@/lib/members/locks'
import { isUuid } from '@/lib/members/page-cursor'
import { memberTrade, memberTradeEvent, memberTradeReport } from '@/lib/members/schema'
import type { Drizzle } from '@/lib/members/viewer'

import { tradePhase, type TradeReportReason } from './rules'

export type NewTradeReport = { tradeId: string; eventId?: string; reason: TradeReportReason }

/** El intercambio tiene algún reporte que el panel no ha mirado. */
export const awaitsReview = sql`exists (select 1 from ${memberTradeReport}
  where ${memberTradeReport.tradeId} = ${memberTrade.id} and ${memberTradeReport.reviewedAt} is null)`

/**
 * Reporta a la otra persona o, con `eventId`, algo que escribió, mientras la conversación se pueda
 * leer. Un bloqueo entre las dos no lo impide: si no, bastaría con bloquear a alguien para que no
 * reporte lo que ya leyó. Solo puede hacerlo una persona, así que nada se oculta solo: lo decide el
 * panel. Repetirlo no cuenta dos veces.
 */
export function reportTrade(
  db: Drizzle,
  memberId: string,
  { tradeId, eventId, reason }: NewTradeReport,
  clock: () => number,
): Promise<'ok' | 'own' | 'not_found'> {
  if (!isUuid(tradeId) || (eventId !== undefined && !isUuid(eventId))) {
    return Promise.resolve('not_found')
  }
  const { fromMemberId, toMemberId } = memberTrade
  return db.transaction(async (tx) => {
    if (!(await holdMember(tx, memberId))) throw new MemberGoneError()
    // Con su cerrojo: la limpieza no se lo lleva mientras se reporta.
    const [trade] = await tx
      .select()
      .from(memberTrade)
      .where(
        and(
          eq(memberTrade.id, tradeId),
          or(eq(fromMemberId, memberId), eq(toMemberId, memberId)),
          sql`not case when ${fromMemberId} = ${memberId} then ${blockedByPanel(toMemberId)}
            else ${blockedByPanel(fromMemberId)} end`,
        ),
      )
      .for('update')
    const now = clock()
    if (!trade || tradePhase(trade, now) === 'gone') return 'not_found'
    if (eventId !== undefined) {
      const [event] = await tx
        .select({ author: memberTradeEvent.memberId })
        .from(memberTradeEvent)
        .where(
          and(
            eq(memberTradeEvent.id, eventId),
            eq(memberTradeEvent.tradeId, tradeId),
            isNull(memberTradeEvent.hiddenBy),
            isNotNull(memberTradeEvent.body),
          ),
        )
      if (!event) return 'not_found'
      if (event.author === memberId) return 'own'
    }
    await tx
      .insert(memberTradeReport)
      .values({ tradeId, eventId, reporterId: memberId, reason, createdAt: new Date(now) })
      .onConflictDoNothing()
    return 'ok'
  })
}

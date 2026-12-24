// Lo que el intercambio de almas guarda de un miembro, para «Descargar mis datos» (AUTH-11). Una
// lista de permitidos: quién es la otra persona, lo que escribió y quién reportó a quién no salen
// nunca. Sus almas se ven como `give`, lo que él daba, o no.
import { and, asc, eq, isNotNull, or, sql } from '@payloadcms/db-postgres/drizzle'

import { barredByPanel } from '@/lib/comments/store'
import {
  memberProfile,
  memberTrade,
  memberTradeChange,
  memberTradeEvent,
  memberTradeHold,
  memberTradeItem,
  memberTradeList,
  memberTradeReport,
} from '@/lib/members/schema'
import type { Drizzle } from '@/lib/members/viewer'

import { readableAt } from './mine'

export async function tradesForExport(db: Drizzle, memberId: string, now: Date) {
  const mine = eq(memberProfile.memberId, memberId)
  // Lo que ya no puede leer no sale: si sigue guardado es porque alguien lo reportó, y se sabría.
  const inTrade = and(
    or(eq(memberTrade.fromMemberId, memberId), eq(memberTrade.toMemberId, memberId)),
    readableAt(now),
  )
  const [lists, held, trades, souls, events, reports, changes] = await Promise.all([
    db
      .select({ profileId: memberTradeList.profileId, listedAt: memberTradeList.listedAt })
      .from(memberTradeList)
      .innerJoin(memberProfile, eq(memberProfile.id, memberTradeList.profileId))
      .where(mine)
      .orderBy(asc(memberTradeList.listedAt), asc(memberTradeList.profileId)),
    db
      .select({
        profileId: memberTradeHold.profileId,
        monsterId: memberTradeHold.monsterId,
        quantity: memberTradeHold.quantity,
      })
      .from(memberTradeHold)
      .innerJoin(memberProfile, eq(memberProfile.id, memberTradeHold.profileId))
      .where(mine)
      .orderBy(asc(memberTradeHold.profileId), asc(memberTradeHold.monsterId)),
    db
      .select({
        id: memberTrade.id,
        fromMemberId: memberTrade.fromMemberId,
        fromProfileId: memberTrade.fromProfileId,
        toProfileId: memberTrade.toProfileId,
        server: memberTrade.server,
        status: memberTrade.status,
        round: memberTrade.round,
        fromConfirmedAt: memberTrade.fromConfirmedAt,
        toConfirmedAt: memberTrade.toConfirmedAt,
        fromReadAt: memberTrade.fromReadAt,
        toReadAt: memberTrade.toReadAt,
        createdAt: memberTrade.createdAt,
        expiresAt: memberTrade.expiresAt,
        closedAt: memberTrade.closedAt,
      })
      .from(memberTrade)
      .where(inTrade)
      .orderBy(asc(memberTrade.createdAt), asc(memberTrade.id)),
    db
      .select({
        tradeId: memberTradeItem.tradeId,
        round: memberTradeItem.round,
        side: memberTradeItem.side,
        monsterId: memberTradeItem.monsterId,
        quantity: memberTradeItem.quantity,
      })
      .from(memberTradeItem)
      .innerJoin(memberTrade, eq(memberTrade.id, memberTradeItem.tradeId))
      .where(inTrade)
      .orderBy(asc(memberTradeItem.round), asc(memberTradeItem.monsterId)),
    db
      .select({
        id: memberTradeEvent.id,
        tradeId: memberTradeEvent.tradeId,
        kind: memberTradeEvent.kind,
        round: memberTradeEvent.round,
        body: memberTradeEvent.body,
        hidden: sql<boolean>`(${isNotNull(memberTradeEvent.hiddenBy)} or ${barredByPanel(memberTradeEvent.memberId)})`,
        createdAt: memberTradeEvent.createdAt,
      })
      .from(memberTradeEvent)
      .innerJoin(memberTrade, eq(memberTrade.id, memberTradeEvent.tradeId))
      .where(and(eq(memberTradeEvent.memberId, memberId), readableAt(now)))
      .orderBy(asc(memberTradeEvent.createdAt), asc(memberTradeEvent.id)),
    db
      .select({
        tradeId: memberTradeReport.tradeId,
        eventId: memberTradeReport.eventId,
        reason: memberTradeReport.reason,
        createdAt: memberTradeReport.createdAt,
      })
      .from(memberTradeReport)
      .where(eq(memberTradeReport.reporterId, memberId))
      .orderBy(asc(memberTradeReport.createdAt), asc(memberTradeReport.id)),
    db
      .select({
        tradeId: memberTradeChange.tradeId,
        profileId: memberTradeChange.profileId,
        monsterId: memberTradeChange.monsterId,
        before: memberTradeChange.before,
        after: memberTradeChange.after,
        undoneAt: memberTradeChange.undoneAt,
      })
      .from(memberTradeChange)
      .innerJoin(memberProfile, eq(memberProfile.id, memberTradeChange.profileId))
      .innerJoin(memberTrade, eq(memberTrade.id, memberTradeChange.tradeId))
      .where(and(mine, readableAt(now)))
      .orderBy(asc(memberTradeChange.tradeId), asc(memberTradeChange.monsterId)),
  ])
  return {
    lists,
    held,
    trades: trades.map((trade) => {
      const startedByMe = trade.fromMemberId === memberId
      const side = startedByMe ? 'from' : 'to'
      return {
        id: trade.id,
        profileId: startedByMe ? trade.fromProfileId : trade.toProfileId,
        server: trade.server,
        startedByMe,
        status: trade.status,
        round: trade.round,
        confirmedAt: startedByMe ? trade.fromConfirmedAt : trade.toConfirmedAt,
        lastReadAt: startedByMe ? trade.fromReadAt : trade.toReadAt,
        createdAt: trade.createdAt,
        expiresAt: trade.expiresAt,
        closedAt: trade.closedAt,
        souls: souls
          .filter((soul) => soul.tradeId === trade.id)
          .map(({ round, monsterId, quantity, side: from }) => ({
            round,
            give: from === side,
            monsterId,
            quantity,
          })),
      }
    }),
    events,
    reports,
    changes,
  }
}

// Lo que falta por ver en los intercambios de un miembro (C2): lo lleva /api/me, para el menú de la
// cuenta y el aviso, y el resumen de la lista de almas. Casi nadie tiene nada: lo último solo si lo hay.
import { and, asc, desc, sql } from '@payloadcms/db-postgres/drizzle'

import { headOf } from '@/lib/members/groups'
import { memberProfile, memberTrade, memberTradeEvent } from '@/lib/members/schema'
import type { Drizzle } from '@/lib/members/viewer'

import { answerDue, mineAt, unreadFor, unseenBy } from './mine'

/** Lo último que hizo o escribió la otra persona sin que se haya visto; `id`, el del paso. */
export type LatestTrade = {
  id: string
  trade: string
  kind: string
  name: string
  head: string | null
  body: string | null
}
export type TradeNews = {
  /** En cuántos hay algo nuevo. */
  unread: number
  /** Cuántas ofertas esperan su respuesta. */
  turns: number
  latest?: LatestTrade
}

/** La otra persona de un intercambio, vista por `memberId`. */
const other = (memberId: string) =>
  sql`${memberProfile.id} = case when ${memberTrade.fromMemberId} = ${memberId}
    then ${memberTrade.toProfileId} else ${memberTrade.fromProfileId} end`

/** Lo último sin ver de cada intercambio, lo más nuevo primero. */
export async function unseenTrades(
  db: Drizzle,
  memberId: string,
  now: Date,
): Promise<(LatestTrade & { at: string })[]> {
  const rows = await db
    .selectDistinctOn([memberTrade.id], {
      id: memberTradeEvent.id,
      trade: memberTrade.id,
      kind: memberTradeEvent.kind,
      name: memberProfile.name,
      breedId: memberProfile.breedId,
      gender: memberProfile.gender,
      // De una oferta oculta solo falta su texto.
      body: sql<
        string | null
      >`case when ${memberTradeEvent.hiddenBy} is null then ${memberTradeEvent.body} end`,
      at: memberTradeEvent.createdAt,
    })
    .from(memberTrade)
    .innerJoin(memberTradeEvent, unseenBy(memberId))
    .innerJoin(memberProfile, other(memberId))
    .where(mineAt(memberId, now))
    .orderBy(memberTrade.id, desc(memberTradeEvent.createdAt), desc(memberTradeEvent.id))
  return rows
    .sort((a, b) => b.at.getTime() - a.at.getTime() || (a.id < b.id ? 1 : -1))
    .map(({ breedId, gender, at, ...latest }) => ({
      ...latest,
      head: headOf(breedId, gender),
      at: at.toISOString(),
    }))
}

export async function tradeNews(db: Drizzle, memberId: string, now: Date): Promise<TradeNews> {
  const [row] = await db
    .select({
      unread: sql<number>`(count(*) filter (where ${unreadFor(memberId)}))::int`,
      turns: sql<number>`(count(*) filter (where ${answerDue(memberId, now)}))::int`,
    })
    .from(memberTrade)
    .where(mineAt(memberId, now))
  const { unread, turns } = row ?? { unread: 0, turns: 0 }
  const [last] = unread > 0 ? await unseenTrades(db, memberId, now) : []
  if (!last) return { unread, turns }
  const { at: _at, ...latest } = last
  return { unread, turns, latest }
}

/** Cuántas ofertas esperan su respuesta, con cualquiera de sus personajes, y las caras de unas pocas. */
export async function answersDue(
  db: Drizzle,
  memberId: string,
  now: Date,
  faces: number,
): Promise<{ count: number; faces: (string | null)[] }> {
  const rows = await db
    .select({
      breedId: memberProfile.breedId,
      gender: memberProfile.gender,
      count: sql<number>`(count(*) over ())::int`,
    })
    .from(memberTrade)
    .innerJoin(memberProfile, other(memberId))
    .where(and(mineAt(memberId, now), answerDue(memberId, now)))
    .orderBy(asc(memberTrade.expiresAt), asc(memberTrade.id))
    .limit(faces)
  return {
    count: rows[0]?.count ?? 0,
    faces: rows.map(({ breedId, gender }) => headOf(breedId, gender)),
  }
}

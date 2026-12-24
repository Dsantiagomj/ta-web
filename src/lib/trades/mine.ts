// Los intercambios de un miembro (C2): su lista y uno con lo que ha pasado en él. Solo los leen sus
// dos personas; para cualquier otra, uno de verdad y uno inventado son lo mismo. Con un bloqueo entre
// las dos, o si el panel bloqueó a la otra, tampoco existe. Todo se dice desde quien mira: `gives` es
// lo que da y `gets` lo que recibe.
import { and, asc, desc, eq, inArray, or, sql, type SQL } from '@payloadcms/db-postgres/drizzle'
import { alias, type PgColumn } from '@payloadcms/db-postgres/drizzle/pg-core'

import { accountBlocked } from '@/lib/comments/store'
import { olderThan, reachable } from '@/lib/conversations/store'
import { premiumOf } from '@/lib/members/groups'
import { encodeCursor, isUuid } from '@/lib/members/page-cursor'
import {
  memberProfile,
  memberTrade,
  memberTradeEvent,
  memberTradeItem,
  memberTradeReport,
} from '@/lib/members/schema'
import type { Drizzle } from '@/lib/members/viewer'

import { appliedOf, previewOf } from './changes'
import {
  CLOSED_TRADE_MS,
  otherSide,
  tradeState,
  type SoulChange,
  type TradeSide,
  type TradeSoul,
  type TradeStatus,
} from './rules'
import { findListed, offeredBy, toTrader, type Trader } from './store'

/** Cuántos trae la lista. Las ofertas que le hacen a alguien no tienen tope: si hay más, lo dice. */
export const TRADES_PAGE_SIZE = 200
/** Cuánto de la conversación trae cada página. */
export const EVENTS_PAGE_SIZE = 100

export type Sides = { gives: TradeSoul[]; gets: TradeSoul[] }
/** Las almas de cada lado que ya no se pueden dar. */
export type Missing = { gives: number[]; gets: number[] }

export type TradeCard = Sides & {
  id: string
  server: string
  person: Trader
  /** Con cuál de sus personajes. */
  me: Trader
  state: TradeStatus
  /** A quién le toca contestar; `null` si no hay nada que contestar. */
  turn: 'me' | 'them' | null
  /** Quién dijo ya que lo hicieron en el juego. */
  confirmed: { me: boolean; them: boolean }
  round: number
  expiresAt: string
  /** Lo último que pasó. */
  changedAt: string
  unread: boolean
}

export type TradeDetail = TradeCard & {
  /**
   * Con alguna no se puede aceptar. De lo que quien mira pidió a alguien sin lista publicada no se
   * sabe nada.
   */
  missing: Missing
  /**
   * Lo que cambia en la lista de quien mira: sin confirmar, lo que cambiaría; ya confirmado, lo que
   * cambió y no ha deshecho.
   */
  changes: SoulChange[]
  canUndo: boolean
  /** Hasta cuándo había leído la conversación; `null` si nunca. */
  seenAt: string | null
  /** Quien mira ya reportó a la otra persona. */
  reported: boolean
  /** Las ofertas de lo que trae `events` y la anterior, para decir qué cambió entre dos. */
  rounds: (Sides & { round: number })[]
  events: {
    id: string
    kind: string
    round: number
    by: 'me' | 'them'
    body: string | null
    at: string
    /** Quien mira ya lo reportó. */
    reported: boolean
  }[]
  /** El cursor de lo anterior, o `null` si no hay más. */
  before: string | null
}

/** Lo cerrado se lee 7 días más. */
export const readableAt = (now: Date): SQL =>
  sql`coalesce(${memberTrade.closedAt}, ${memberTrade.expiresAt}) > ${new Date(now.getTime() - CLOSED_TRADE_MS).toISOString()}::timestamptz`

/** Que quien mira pueda ver a la otra persona; tampoco si el panel bloqueó su cuenta. */
const visible = (memberId: string, other: PgColumn) =>
  and(reachable(memberId, other), sql`not ${accountBlocked(other)}`)

/** Los intercambios que un miembro puede leer. */
export const mineAt = (memberId: string, now: Date): SQL =>
  and(
    or(
      and(eq(memberTrade.fromMemberId, memberId), visible(memberId, memberTrade.toMemberId)),
      and(eq(memberTrade.toMemberId, memberId), visible(memberId, memberTrade.fromMemberId)),
    ),
    readableAt(now),
  )!

/** Un mensaje oculto no está; de una oferta oculta solo falta su texto. */
const shown = sql`(${memberTradeEvent.kind} <> 'message' or ${memberTradeEvent.hiddenBy} is null)`
const eventsOf = sql`${memberTradeEvent.tradeId} = ${memberTrade.id} and ${shown}`
const changedAt = sql<string>`(select max(${memberTradeEvent.createdAt}) from ${memberTradeEvent} where ${eventsOf})`
/** El paso lo dio la otra persona después de la última lectura de quien mira. */
export const unseenBy = (memberId: string) => sql`(${eventsOf}
    and ${memberTradeEvent.memberId} <> ${memberId}
    and ${memberTradeEvent.createdAt} > coalesce(case when ${memberTrade.fromMemberId} = ${memberId}
      then ${memberTrade.fromReadAt} else ${memberTrade.toReadAt} end, '-infinity'::timestamptz))`
export const unreadFor = (memberId: string) =>
  sql<boolean>`exists (select 1 from ${memberTradeEvent} where ${unseenBy(memberId)})`
/** Le toca contestar la última oferta, que aún no caducó. */
export const answerDue = (memberId: string, now: Date) =>
  sql<boolean>`(${memberTrade.status} = 'open' and ${memberTrade.expiresAt} > ${now.toISOString()}::timestamptz
    and ${memberTrade.turn} = case when ${memberTrade.fromMemberId} = ${memberId} then 'from' else 'to' end)`

const fromProfile = alias(memberProfile, 'from_profile')
const toProfile = alias(memberProfile, 'to_profile')

type Item = typeof memberTradeItem.$inferSelect

/** Las almas de todas las rondas de esos intercambios, en orden. */
export const itemsOf = (db: Drizzle, tradeIds: string[]): Promise<Item[]> =>
  db
    .select()
    .from(memberTradeItem)
    .where(inArray(memberTradeItem.tradeId, tradeIds))
    .orderBy(asc(memberTradeItem.round), asc(memberTradeItem.monsterId))

/** Lo que da y recibe `side` en una ronda. */
export function sidesOf(items: readonly Item[], round: number, side: TradeSide): Sides {
  const of = (wanted: TradeSide) =>
    items
      .filter((item) => item.round === round && item.side === wanted)
      .map(({ monsterId, quantity }) => ({ monsterId, quantity }))
  return { gives: of(side), gets: of(otherSide(side)) }
}

async function read(
  db: Drizzle,
  memberId: string,
  now: Date,
  { id, limit = 1 }: { id?: string; limit?: number },
) {
  const live = sql`(${memberTrade.status} in ('open', 'accepted') and ${memberTrade.expiresAt} > ${now.toISOString()}::timestamptz)`
  // Espera algo suyo: contestar, o confirmar lo que la otra persona ya confirmó.
  const startedByMe = sql`${memberTrade.fromMemberId} = ${memberId}`
  const myTurn = sql`case ${memberTrade.status}
    when 'open' then ${memberTrade.turn} = case when ${startedByMe} then 'from' else 'to' end
    else case when ${startedByMe}
      then ${memberTrade.fromConfirmedAt} is null and ${memberTrade.toConfirmedAt} is not null
      else ${memberTrade.toConfirmedAt} is null and ${memberTrade.fromConfirmedAt} is not null end
    end`
  const rows = await db
    .select({
      trade: memberTrade,
      from: fromProfile,
      to: toProfile,
      changedAt,
      unread: unreadFor(memberId),
    })
    .from(memberTrade)
    .innerJoin(fromProfile, eq(fromProfile.id, memberTrade.fromProfileId))
    .innerJoin(toProfile, eq(toProfile.id, memberTrade.toProfileId))
    .where(and(mineAt(memberId, now), id === undefined ? undefined : eq(memberTrade.id, id)))
    .orderBy(
      sql`${live} desc`,
      sql`${live} and (${myTurn}) desc`,
      sql`${changedAt} desc nulls last`,
      asc(memberTrade.id),
    )
    .limit(limit)
  if (rows.length === 0) return []
  const items = await itemsOf(
    db,
    rows.map((row) => row.trade.id),
  )
  return rows.map(({ trade, from, to, ...row }) => {
    const side: TradeSide = trade.fromMemberId === memberId ? 'from' : 'to'
    const own = items.filter((item) => item.tradeId === trade.id && item.round <= trade.round)
    const state = tradeState(trade, now.getTime())
    const card: TradeCard = {
      id: trade.id,
      server: trade.server,
      person: toTrader(side === 'from' ? to : from),
      me: toTrader(side === 'from' ? from : to),
      state,
      turn: state === 'open' ? (trade.turn === side ? 'me' : 'them') : null,
      confirmed:
        side === 'from'
          ? { me: trade.fromConfirmedAt !== null, them: trade.toConfirmedAt !== null }
          : { me: trade.toConfirmedAt !== null, them: trade.fromConfirmedAt !== null },
      round: trade.round,
      ...sidesOf(own, trade.round, side),
      expiresAt: trade.expiresAt.toISOString(),
      changedAt: new Date(row.changedAt ?? trade.createdAt).toISOString(),
      unread: row.unread,
    }
    return { trade, side, items: own, card }
  })
}

/**
 * Los intercambios de una cuenta, con cualquiera de sus personajes: primero los que esperan su
 * respuesta o su confirmación, después los demás que siguen y al final los cerrados. `more`, si no cabían todos.
 */
export async function myTrades(
  db: Drizzle,
  memberId: string,
  now: Date,
  limit = TRADES_PAGE_SIZE,
): Promise<{ trades: TradeCard[]; more: boolean }> {
  const found = await read(db, memberId, now, { limit: limit + 1 })
  return { trades: found.slice(0, limit).map(({ card }) => card), more: found.length > limit }
}

type Parties = Pick<
  typeof memberTrade.$inferSelect,
  'fromMemberId' | 'fromProfileId' | 'toMemberId' | 'toProfileId'
>

/**
 * Las almas de un lado que ese personaje ya no puede dar. Una cuenta sin Premium no lleva la cuenta
 * de sus repetidas: lo que dice que da no se puede comprobar, así que no le falta ninguna. Una
 * consulta detrás de otra, porque también se usa con los cerrojos puestos.
 */
export async function missingFrom(
  db: Drizzle,
  trade: Parties,
  side: TradeSide,
  souls: readonly TradeSoul[],
  now: Date,
): Promise<number[]> {
  const [memberId, profileId] =
    side === 'from'
      ? [trade.fromMemberId, trade.fromProfileId]
      : [trade.toMemberId, trade.toProfileId]
  if (!(await premiumOf(db, memberId, now))) return []
  const ids = souls.map((soul) => soul.monsterId)
  const offered = await offeredBy(db, profileId, ids, now)
  return souls
    .filter((soul) => (offered.get(soul.monsterId) ?? 0) < soul.quantity)
    .map((soul) => soul.monsterId)
}

/**
 * Un intercambio y lo último que ha pasado en él, o con `before` lo anterior a ese cursor; `null` si
 * quien mira no es una de sus dos personas.
 */
export async function readTrade(
  db: Drizzle,
  memberId: string,
  id: string,
  now: Date,
  before: string | null = null,
): Promise<TradeDetail | null> {
  if (!isUuid(id)) return null
  const [found] = await read(db, memberId, now, { id })
  if (!found) return null
  const { trade, side, items, card } = found
  const open = card.state === 'open'
  // Lo que pidió quien mira a alguien que no publica su lista no se dice si lo tiene: pedir serviría
  // para averiguarlo. Lo ve esa persona, que es quien contesta.
  const { server } = trade
  const told =
    card.turn === 'me' ||
    (open && (await findListed(db, { memberId, server }, card.person.id, now)) !== undefined)
  const { me: confirmed } = card.confirmed
  const profileId = side === 'from' ? trade.fromProfileId : trade.toProfileId
  const changesOf = () => {
    if (confirmed) return appliedOf(db, id, profileId)
    return card.state === 'accepted' ? previewOf(db, { memberId, profileId }, card, now) : []
  }
  const [rows, gives, gets, changes, reports] = await Promise.all([
    db
      .select()
      .from(memberTradeEvent)
      .where(and(eq(memberTradeEvent.tradeId, id), shown, olderThan(before, memberTradeEvent)))
      .orderBy(desc(memberTradeEvent.createdAt), desc(memberTradeEvent.id))
      .limit(EVENTS_PAGE_SIZE + 1),
    open ? missingFrom(db, trade, side, card.gives, now) : [],
    told ? missingFrom(db, trade, otherSide(side), card.gets, now) : [],
    changesOf(),
    db
      .select({ eventId: memberTradeReport.eventId })
      .from(memberTradeReport)
      .where(and(eq(memberTradeReport.tradeId, id), eq(memberTradeReport.reporterId, memberId))),
  ])
  const reported = new Set(reports.map((report) => report.eventId))
  const events = rows.slice(0, EVENTS_PAGE_SIZE).reverse()
  const oldest = events[0]
  const from = (oldest?.round ?? 1) - 1
  const rounds = [...new Set(items.map((item) => item.round))].filter((round) => round >= from)
  return {
    ...card,
    missing: { gives, gets },
    changes,
    canUndo:
      confirmed && (card.state === 'accepted' || (card.state !== 'done' && changes.length > 0)),
    seenAt: (side === 'from' ? trade.fromReadAt : trade.toReadAt)?.toISOString() ?? null,
    // Sin `eventId`, el reporte es de la persona.
    reported: reported.has(null),
    rounds: rounds.map((round) => ({ round, ...sidesOf(items, round, side) })),
    events: events.map((event) => ({
      id: event.id,
      kind: event.kind,
      round: event.round,
      by: event.memberId === memberId ? 'me' : 'them',
      body: event.hiddenBy === null ? event.body : null,
      at: event.createdAt.toISOString(),
      reported: reported.has(event.id),
    })),
    before:
      rows.length > EVENTS_PAGE_SIZE && oldest ? encodeCursor(oldest.createdAt, oldest.id) : null,
  }
}

// Los intercambios en el panel (C2): lo que alguien reportó, los mensajes ocultos y lo que se decide
// con ello. Quien modera ve lo reportado y unos pocos mensajes de alrededor, nunca la conversación
// entera ni lo que nadie ha reportado. Solo lo importa la moderación del panel, que comprueba el
// permiso.
import { and, count, eq, inArray, isNotNull, isNull, sql } from '@payloadcms/db-postgres/drizzle'
import { alias, unionAll } from '@payloadcms/db-postgres/drizzle/pg-core'

import { blockedByPanel } from '@/lib/comments/store'
import { headOf } from '@/lib/members/groups'
import { retryDeadlocks } from '@/lib/members/locks'
import { isUuid } from '@/lib/members/page-cursor'
import {
  memberProfile,
  memberTrade,
  memberTradeEvent,
  memberTradeReport,
} from '@/lib/members/schema'
import type { Drizzle } from '@/lib/members/viewer'

import { announceModerated } from './announce'
import { tradePhase, type TradeReportReason } from './rules'

/** `person`: la otra persona del intercambio, no algo que escribió. Su `id` es el del reporte. */
export type TradeItemKind = 'person' | 'message'
/** Sin «Todos»: lo que nadie reportó son conversaciones privadas. */
export type TradeModerationTab = 'reported' | 'hidden'
export type TradeModerationAction = 'hide' | 'show' | 'keep' | 'delete'

type Near = { id: string; name: string; body: string; after: boolean }
export type TradeModerationItem = {
  kind: TradeItemKind
  id: string
  tradeId: string
  /** Quien escribió el mensaje, o la persona reportada. */
  memberId: string
  author: { name: string; head: string | null }
  /** Con quién era el intercambio. */
  other: string
  server: string
  /** De una persona, vacío: lo que escribió va en `around`. */
  body: string
  createdAt: string
  hidden: boolean
  /** La conversación ya no la lee nadie y solo espera la revisión. */
  gone: boolean
  reason: TradeReportReason | null
  authorBlocked: boolean
  /** Unos pocos mensajes: los de alrededor del reportado, o los últimos si es una persona. */
  around: Near[]
}

/** Cuántos mensajes de contexto se enseñan a cada lado del reportado. */
const AROUND = 2

const pending = isNull(memberTradeReport.reviewedAt)
const reportedEvent = sql`exists (select 1 from ${memberTradeReport}
  where ${memberTradeReport.eventId} = ${memberTradeEvent.id} and ${pending})`
const reportedPerson = and(isNull(memberTradeReport.eventId), pending)

/** La cola: personas y mensajes juntos, de lo más nuevo a lo más viejo. */
export async function listTradeModeration(
  db: Drizzle,
  tab: TradeModerationTab,
  now: number,
  { limit = 50, offset = 0 }: { limit?: number; offset?: number } = {},
): Promise<TradeModerationItem[]> {
  const messages = db
    .select({
      kind: sql<TradeItemKind>`'message'`.as('kind'),
      id: memberTradeEvent.id,
      at: memberTradeEvent.createdAt,
    })
    .from(memberTradeEvent)
    .where(tab === 'reported' ? reportedEvent : isNotNull(memberTradeEvent.hiddenBy))
  const people = db
    .select({
      kind: sql<TradeItemKind>`'person'`.as('kind'),
      id: memberTradeReport.id,
      at: memberTradeReport.createdAt,
    })
    .from(memberTradeReport)
    .where(reportedPerson)
  const all = tab === 'reported' ? unionAll(messages, people) : messages
  // Por número de columna, que es lo que admite una unión: la hora y, a la misma, el `id`.
  const found = await all
    .orderBy(sql`3 desc`, sql`2 desc`)
    .limit(limit)
    .offset(offset)
  const idsOf = (kind: TradeItemKind) =>
    found.filter((item) => item.kind === kind).map((item) => item.id)
  const items = await Promise.all([
    messageItems(db, idsOf('message'), now),
    personItems(db, idsOf('person'), now),
  ])
  const byId = new Map(items.flat().map((item) => [item.id, item]))
  // Lo borrado entre las dos lecturas ya no está.
  return found.flatMap((item) => byId.get(item.id) ?? [])
}

const author = alias(memberProfile, 'author')
const other = alias(memberProfile, 'other')
const { fromMemberId, fromProfileId, toProfileId } = memberTrade
const people = {
  name: author.name,
  breedId: author.breedId,
  gender: author.gender,
  other: other.name,
  blocked: blockedByPanel(author.memberId),
}

type Row = {
  trade: typeof memberTrade.$inferSelect
  memberId: string
  name: string
  breedId: number | null
  gender: string | null
  other: string
  blocked: boolean
}
const itemOf = ({ trade, memberId, ...row }: Row, now: number) => ({
  tradeId: trade.id,
  memberId,
  author: { name: row.name, head: headOf(row.breedId, row.gender) },
  other: row.other,
  server: trade.server,
  gone: tradePhase(trade, now) === 'gone',
  authorBlocked: row.blocked,
})

async function messageItems(
  db: Drizzle,
  ids: string[],
  now: number,
): Promise<TradeModerationItem[]> {
  if (ids.length === 0) return []
  const wroteFrom = sql`${memberTradeEvent.memberId} = ${fromMemberId}`
  const [rows, reports, near] = await Promise.all([
    db
      .select({
        event: memberTradeEvent,
        trade: memberTrade,
        memberId: memberTradeEvent.memberId,
        ...people,
      })
      .from(memberTradeEvent)
      .innerJoin(memberTrade, eq(memberTrade.id, memberTradeEvent.tradeId))
      .innerJoin(
        author,
        sql`${author.id} = case when ${wroteFrom} then ${fromProfileId} else ${toProfileId} end`,
      )
      .innerJoin(
        other,
        sql`${other.id} = case when ${wroteFrom} then ${toProfileId} else ${fromProfileId} end`,
      )
      .where(inArray(memberTradeEvent.id, ids)),
    db
      .select({ eventId: memberTradeReport.eventId, reason: memberTradeReport.reason })
      .from(memberTradeReport)
      .where(and(inArray(memberTradeReport.eventId, ids), pending)),
    messagesAround(db, ids),
  ])
  return rows.map(({ event, ...row }) => ({
    kind: 'message',
    id: event.id,
    ...itemOf(row, now),
    body: event.body ?? '',
    createdAt: event.createdAt.toISOString(),
    hidden: event.hiddenBy !== null,
    reason: reasonOf(reports.find((report) => report.eventId === event.id)),
    around: near.filter((one) => one.about === event.id).map(toNear),
  }))
}

async function personItems(
  db: Drizzle,
  ids: string[],
  now: number,
): Promise<TradeModerationItem[]> {
  if (ids.length === 0) return []
  const byFrom = sql`${memberTradeReport.reporterId} = ${fromMemberId}`
  const rows = await db
    .select({ report: memberTradeReport, trade: memberTrade, memberId: author.memberId, ...people })
    .from(memberTradeReport)
    .innerJoin(memberTrade, eq(memberTrade.id, memberTradeReport.tradeId))
    .innerJoin(
      author,
      sql`${author.id} = case when ${byFrom} then ${toProfileId} else ${fromProfileId} end`,
    )
    .innerJoin(
      other,
      sql`${other.id} = case when ${byFrom} then ${fromProfileId} else ${toProfileId} end`,
    )
    .where(inArray(memberTradeReport.id, ids))
  // Se borraron entre las dos lecturas.
  if (rows.length === 0) return []
  // Una consulta para todos: con una por reporte, una página llena ocuparía todas las conexiones.
  const latest = await db
    .select({ tradeId: memberTradeEvent.tradeId, ...written })
    .from(memberTradeEvent)
    .innerJoin(memberTrade, eq(memberTrade.id, memberTradeEvent.tradeId))
    .innerJoin(memberProfile, writer)
    .where(
      and(
        inArray(
          memberTradeEvent.tradeId,
          rows.map(({ trade }) => trade.id),
        ),
        sql`${memberTradeEvent.id} in (
          select e.id from ${memberTradeEvent} e
          where e.trade_id = ${memberTrade.id} and e.body is not null
          order by e.created_at desc, e.id desc limit ${2 * AROUND})`,
      ),
    )
    .orderBy(memberTradeEvent.createdAt, memberTradeEvent.id)
  return rows.map(({ report, ...row }) => ({
    kind: 'person',
    id: report.id,
    ...itemOf(row, now),
    body: '',
    createdAt: report.createdAt.toISOString(),
    hidden: false,
    reason: reasonOf(report),
    around: latest
      .filter((one) => one.tradeId === row.trade.id)
      .map((one) => toNear({ ...one, after: false })),
  }))
}

const reasonOf = (report?: { reason: string }) => (report?.reason as TradeReportReason) ?? null
const toNear = ({ id, name, body, after }: Omit<Near, 'body'> & { body: string | null }): Near => ({
  id,
  name,
  body: body ?? '',
  after,
})

/** Un texto y el nombre del personaje con el que se escribió. */
const written = {
  id: memberTradeEvent.id,
  name: memberProfile.name,
  body: memberTradeEvent.body,
}
const writer = sql`${memberProfile.id} = case when ${memberTradeEvent.memberId} = ${fromMemberId}
  then ${fromProfileId} else ${toProfileId} end`

/** Los textos de justo antes y justo después de cada uno, también los ocultos. */
async function messagesAround(db: Drizzle, ids: string[]) {
  const about = alias(memberTradeEvent, 'about')
  const near = (after: boolean) => {
    const side = after ? sql`>` : sql`<`
    const order = after ? sql`asc` : sql`desc`
    return db
      .select({ about: about.id, after: sql<boolean>`${after}::boolean`, ...written })
      .from(about)
      .innerJoin(
        memberTradeEvent,
        // Lo primero acota a su conversación: sin ello se mirarían todas las guardadas.
        sql`${memberTradeEvent.tradeId} = ${about.tradeId} and ${memberTradeEvent.id} in (
          select e.id from ${memberTradeEvent} e
          where e.trade_id = ${about.tradeId} and e.body is not null
            and (e.created_at, e.id) ${side} (${about.createdAt}, ${about.id})
          order by e.created_at ${order}, e.id ${order} limit ${AROUND})`,
      )
      .innerJoin(memberTrade, eq(memberTrade.id, memberTradeEvent.tradeId))
      .innerJoin(memberProfile, writer)
      .where(inArray(about.id, ids))
      .orderBy(memberTradeEvent.createdAt, memberTradeEvent.id)
  }
  return (await Promise.all([near(false), near(true)])).flat()
}

/** Cuántas personas y mensajes esperan al panel (se suma al número del menú). */
export async function pendingTradeModeration(db: Drizzle): Promise<number> {
  const [row] = await db.select({ n: count() }).from(memberTradeReport).where(pending)
  return row?.n ?? 0
}

/**
 * Lo que decide el panel. De un mensaje: ocultarlo, volver a mostrarlo, «Está bien, dejarlo» o
 * borrarlo; el de una oferta pierde el texto, y la oferta se queda. De una persona solo se descarta
 * el reporte: bloquearla es aparte. Todo da por mirado lo reportado, y un intercambio que ya no lee
 * nadie se va en la siguiente limpieza. `missing`: ya no está, o cambió mientras se decidía.
 */
export async function moderateTrade(
  db: Drizzle,
  { kind, id }: { kind: TradeItemKind; id: string },
  action: TradeModerationAction,
  clock: () => number,
): Promise<'done' | 'missing'> {
  if (!isUuid(id)) return 'missing'
  const at = () => new Date(clock())
  if (kind === 'person') {
    if (action !== 'keep') return 'missing'
    return db
      .update(memberTradeReport)
      .set({ reviewedAt: at() })
      .where(and(eq(memberTradeReport.id, id), reportedPerson))
      .returning({ id: memberTradeReport.id })
      .then((changed) => (changed.length > 0 ? 'done' : 'missing'))
  }
  // Borrar un mensaje se cruza con quien elimina su cuenta.
  const tradeId = await retryDeadlocks(() =>
    db.transaction(async (tx) => {
      const [found] = await tx
        .select({ tradeId: memberTradeEvent.tradeId })
        .from(memberTradeEvent)
        .where(eq(memberTradeEvent.id, id))
      if (!found) return null
      // Primero el intercambio, como todo lo que escribe en él.
      const [trade] = await tx
        .select()
        .from(memberTrade)
        .where(eq(memberTrade.id, found.tradeId))
        .for('update')
      if (!trade) return null
      // Volver a mostrar lo que ya no lee nadie no tiene sentido: solo se borra.
      if (action !== 'delete' && tradePhase(trade, clock()) === 'gone') return null
      const mine = and(eq(memberTradeEvent.id, id), isNotNull(memberTradeEvent.body))
      const set = {
        hide: { hiddenBy: 'moderator' },
        show: { hiddenBy: null },
        keep: { hiddenBy: null },
        delete: { hiddenBy: null, body: null },
      }[action]
      const erased =
        action === 'delete'
          ? await tx
              .delete(memberTradeEvent)
              .where(and(mine, eq(memberTradeEvent.kind, 'message')))
              .returning({ id: memberTradeEvent.id })
          : []
      if (erased.length > 0) return trade.id
      const changed = await tx
        .update(memberTradeEvent)
        .set(set)
        .where(action === 'keep' ? and(mine, isNull(memberTradeEvent.hiddenBy)) : mine)
        .returning({ id: memberTradeEvent.id })
      if (changed.length === 0) return null
      await tx
        .update(memberTradeReport)
        .set({ reviewedAt: at() })
        .where(and(eq(memberTradeReport.eventId, id), pending))
      return trade.id
    }),
  )
  if (tradeId === null) return 'missing'
  if (action !== 'keep') await announceModerated(db, tradeId, clock())
  return 'done'
}

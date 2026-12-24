// Ofrecer un cambio de almas, contraofertar, aceptarlo y cerrarlo (C2). Nada cambia hasta que la otra
// persona acepta, y aceptar no toca las almas de nadie: solo las reserva (`promised` en store.ts).
// Cada escritura es una transacción con los cerrojos siempre en este orden, el del tablero y el del
// borrado de una cuenta (members/locks.ts), para que ninguna espere a otra que la espera a ella:
//   1. las cuentas (`holdMember`), la propia antes;
//   2. el turno de la propia (`lockMemberComments`): sus ofertas se cuentan de una en una, y nada
//      suyo sale mientras el panel la bloquea;
//   3. los dos personajes, por id: dos cambios que quieren la misma última repetida van en fila;
//   4. el intercambio.
// La hora, las almas y los bloqueos se leen con los cerrojos ya puestos, cada cosa en su consulta: la
// que espera a un cerrojo no ve lo que se guardó mientras esperaba.
import {
  and,
  count,
  eq,
  gt,
  inArray,
  lte,
  or,
  sql,
  type SQL,
} from '@payloadcms/db-postgres/drizzle'

import { isBarred, lockMemberComments } from '@/lib/comments/store'
import { REPORTED_WAIT_MS } from '@/lib/conversations/rules'
import { takeLimit } from '@/lib/members/account-http'
import { MemberGoneError } from '@/lib/members/gone'
import { premiumOf } from '@/lib/members/groups'
import { holdMember } from '@/lib/members/locks'
import { isUuid } from '@/lib/members/page-cursor'
import { memberProfile, memberTrade, memberTradeEvent, memberTradeItem } from '@/lib/members/schema'
import type { Drizzle } from '@/lib/members/viewer'

import type { ProgressChange } from './changes'
import { itemsOf, mineAt, missingFrom, readableAt, sidesOf, type Missing, type Sides } from './mine'
import {
  CLOSED_TRADE_MS,
  CONFIRM_TTL_MS,
  MAX_OPEN_TRADES,
  otherSide,
  sameSouls,
  TRADE_LIMITS,
  tradeOffersKey,
  tradeState,
  TURN_TTL_MS,
  type TradeAction,
  type TradeSide,
  type TradeSoul,
  type TradeStatus,
} from './rules'
import { awaitsReview } from './safety'
import { findListed, markedBy } from './store'

type Tx = Parameters<Parameters<Drizzle['transaction']>[0]>[0]
type Clock = () => number
type Trade = typeof memberTrade.$inferSelect

/** Por qué no se pudo. `http.ts` les pone su código de respuesta. */
export type OfferRefusal =
  | 'not_found'
  | 'blocked'
  | 'character_required'
  | 'server_required'
  /** Uno de los dos personajes ya no está en el servidor del intercambio. */
  | 'server_changed'
  /** Esos dos personajes ya tienen uno en marcha: `id` dice cuál. */
  | 'already_open'
  | 'too_many_open'
  | 'offer_limit'
  /** Alguna alma ya no la tiene quien la da: `missing` dice cuáles. */
  | 'souls_unavailable'
  /** Una contraoferta igual que lo que hay. */
  | 'same_offer'
  /** Respondía a otra ronda: la oferta cambió mientras tanto. */
  | 'stale_round'
  /** Ya terminó, o caducó. */
  | 'closed'
  /** Sigue en marcha, pero eso no toca ahora, o no le toca a esa persona. */
  | 'not_now'
  | 'message_limit'
  /** Su lista llegó al tope de filas: nada se guardó. */
  | 'list_full'

/** El id del intercambio, con lo que cambió en su lista si cambió algo, o por qué no se pudo. */
export type OfferOutcome =
  // `quiet`: solo cambió su propia lista, así que a la otra persona no se le avisa.
  | { ok: true; id: string; progress?: ProgressChange; quiet?: boolean }
  | { ok: false; error: OfferRefusal; id?: string; missing?: Missing }

export const no = (
  error: OfferRefusal,
  extra: { id?: string; missing?: Missing } = {},
): OfferOutcome => ({
  ok: false,
  error,
  ...extra,
})
const done = (id: string) => ({ ok: true, id }) as const

/** Los dos personajes con su cerrojo, por id. El que falta es que se borró. */
async function lockPair(tx: Tx, one: string, other: string) {
  const profiles = await tx
    .select({
      id: memberProfile.id,
      memberId: memberProfile.memberId,
      breedId: memberProfile.breedId,
      server: memberProfile.server,
    })
    .from(memberProfile)
    .where(inArray(memberProfile.id, [one, other]))
    .orderBy(memberProfile.id)
    .for('no key update')
  return new Map(profiles.map((profile) => [profile.id, profile]))
}

/**
 * Lo que no se puede ofrecer. De lo propio, con Premium vale lo que sobra, y sin él, que no lleva la
 * cuenta, cualquier alma marcada. De la otra persona solo se mira lo que ya enseña en su lista
 * (`shown`): decir que no de lo demás contaría lo que no quiso enseñar. Al aceptar se mira todo.
 */
async function unavailable(
  tx: Tx,
  trade: Parameters<typeof missingFrom>[1],
  side: TradeSide,
  { gives, gets }: Sides,
  shown: boolean,
  now: Date,
): Promise<Missing | null> {
  const memberId = side === 'from' ? trade.fromMemberId : trade.toMemberId
  const profileId = side === 'from' ? trade.fromProfileId : trade.toProfileId
  let mine = await missingFrom(tx, trade, side, gives, now)
  if (mine.length === 0 && !(await premiumOf(tx, memberId, now))) {
    const ids = gives.map((soul) => soul.monsterId)
    const marked = await markedBy(tx, profileId, ids)
    mine = ids.filter((id) => !marked.has(id))
  }
  const theirs = shown ? await missingFrom(tx, trade, otherSide(side), gets, now) : []
  return mine.length + theirs.length > 0 ? { gives: mine, gets: theirs } : null
}

/** Guarda una oferta: sus almas, en su ronda, y el paso en la conversación. */
async function saveRound(
  tx: Tx,
  { id, round }: Pick<Trade, 'id' | 'round'>,
  by: { memberId: string; side: TradeSide },
  { gives, gets, note }: Offer,
  createdAt: Date,
) {
  const rows = (side: TradeSide, souls: readonly TradeSoul[]) =>
    souls.map((soul) => ({ tradeId: id, round, side, ...soul }))
  await tx
    .insert(memberTradeItem)
    .values([...rows(by.side, gives), ...rows(otherSide(by.side), gets)])
  await tx.insert(memberTradeEvent).values({
    tradeId: id,
    memberId: by.memberId,
    kind: round === 1 ? 'offer' : 'counter',
    round,
    body: note,
    createdAt,
  })
}

/** Desde quien la hace: lo que da, lo que pide y, si quiere, un mensaje. */
export type Offer = Sides & { note: string | null }

/**
 * El intercambio que esos dos personajes ya tienen en marcha, si lo hay. Uno caducado se cierra aquí,
 * porque para la base sigue abierto y no dejaría hacer otro.
 */
async function currentOf(tx: Tx, one: string, other: string, now: number) {
  const [trade] = await tx
    .select()
    .from(memberTrade)
    .where(
      and(
        inArray(memberTrade.status, ['open', 'accepted']),
        or(
          and(eq(memberTrade.fromProfileId, one), eq(memberTrade.toProfileId, other)),
          and(eq(memberTrade.fromProfileId, other), eq(memberTrade.toProfileId, one)),
        ),
      ),
    )
    .for('update')
  if (!trade) return undefined
  const state = tradeState(trade, now)
  if (state === trade.status) return trade.id
  await tx
    .update(memberTrade)
    .set({ status: state, closedAt: trade.expiresAt })
    .where(eq(memberTrade.id, trade.id))
  return undefined
}

/**
 * Ofrece un cambio a un personaje de las listas, desde cualquier cuenta. A quien no se puede ver allí
 * no se le ofrece nada, y responde igual que si no existiera.
 */
export function makeOffer(
  db: Drizzle,
  memberId: string,
  offer: Offer & { profileId: string; to: string },
  clock: Clock,
): Promise<OfferOutcome> {
  const { profileId, to } = offer
  if (!isUuid(to)) return Promise.resolve(no('not_found'))
  return db.transaction(async (tx) => {
    if (!(await holdMember(tx, memberId))) throw new MemberGoneError()
    const [person] = await tx
      .select({ memberId: memberProfile.memberId })
      .from(memberProfile)
      .where(eq(memberProfile.id, to))
    // Si se está borrando, espera aquí, antes de tener ninguna fila que ese borrado necesite.
    const there = person !== undefined && (await holdMember(tx, person.memberId))
    await lockMemberComments(tx, memberId)
    if (await isBarred(tx, memberId)) return no('blocked')
    const pair = await lockPair(tx, profileId, to)
    const mine = pair.get(profileId)
    if (mine?.memberId !== memberId) return no('not_found')
    if (mine.breedId === null) return no('character_required')
    const { server } = mine
    if (!server) return no('server_required')
    // Lo propio va antes: si no, el error diría si alguien que no se ve existe de verdad.
    if (!there || !pair.has(to)) return no('not_found')
    const now = clock()
    const at = new Date(now)
    if (!(await findListed(tx, { memberId, server }, to, at))) return no('not_found')
    const current = await currentOf(tx, profileId, to, now)
    if (current) return no('already_open', { id: current })
    const [open] = await tx
      .select({ n: count() })
      .from(memberTrade)
      .where(
        // Las que hizo: con las que le hacen, otros podrían dejarle sin poder ofrecer.
        and(
          eq(memberTrade.fromMemberId, memberId),
          eq(memberTrade.status, 'open'),
          gt(memberTrade.expiresAt, at),
        ),
      )
    if ((open?.n ?? 0) >= MAX_OPEN_TRADES) return no('too_many_open')
    const parties = {
      fromMemberId: memberId,
      fromProfileId: profileId,
      toMemberId: person.memberId,
      toProfileId: to,
    }
    const missing = await unavailable(tx, parties, 'from', offer, true, at)
    if (missing) return no('souls_unavailable', { missing })
    // Lo último: la que no se hizo no gasta de las de hoy.
    if (!(await takeLimit(tx, tradeOffersKey(memberId), TRADE_LIMITS.offer, now))) {
      return no('offer_limit')
    }
    const [trade] = await tx
      .insert(memberTrade)
      .values({
        server,
        ...parties,
        fromReadAt: at,
        createdAt: at,
        expiresAt: new Date(now + TURN_TTL_MS),
      })
      .returning({ id: memberTrade.id, round: memberTrade.round })
    await saveRound(tx, trade!, { memberId, side: 'from' }, offer, at)
    return done(trade!.id)
  })
}

export type Turn = {
  tx: Tx
  trade: Trade
  side: TradeSide
  at: Date
  /** El estado ahora, contando lo que caducó. */
  state: TradeStatus
  /** Los dos personajes siguen en el servidor del intercambio. */
  sameServer: boolean
  /** Apunta el paso en la conversación. */
  log: (kind: string) => Promise<unknown>
  /** Guarda el cambio y apunta que quien lo hizo ya vio lo que había. */
  save: (set: Partial<typeof memberTrade.$inferInsert>) => Promise<{ ok: true; id: string }>
}

/**
 * Lo común a contestar: los cerrojos, y que siga en marcha en la ronda que esa persona vio. Con
 * `publishes`, algo suyo le llega a la otra persona, y a quien bloqueó el panel no se le deja. Con
 * `ownList`, solo cambia la lista propia: vale también uno que terminó, y uno que ya no ve por un
 * bloqueo, que si no se pudo responde como si no existiera.
 */
export function withTrade(
  db: Drizzle,
  memberId: string,
  id: string,
  round: number,
  how: { clock: Clock; publishes: boolean; ownList?: boolean },
  run: (turn: Turn) => Promise<OfferOutcome>,
): Promise<OfferOutcome> {
  if (!isUuid(id)) return Promise.resolve(no('not_found'))
  return db.transaction(async (tx) => {
    if (!(await holdMember(tx, memberId))) throw new MemberGoneError()
    await lockMemberComments(tx, memberId)
    if (how.publishes && (await isBarred(tx, memberId))) return no('blocked')
    // Sus personajes no cambian nunca: se leen sin cerrojo para poder bloquearlos antes que a él.
    const [parties] = await tx
      .select({ from: memberTrade.fromProfileId, to: memberTrade.toProfileId })
      .from(memberTrade)
      .where(
        and(
          eq(memberTrade.id, id),
          or(eq(memberTrade.fromMemberId, memberId), eq(memberTrade.toMemberId, memberId)),
        ),
      )
    if (!parties) return no('not_found')
    const pair = await lockPair(tx, parties.from, parties.to)
    await tx
      .select({ id: memberTrade.id })
      .from(memberTrade)
      .where(eq(memberTrade.id, id))
      .for('update')
    const now = how.clock()
    const at = new Date(now)
    const find = async (which: SQL) =>
      (
        await tx
          .select()
          .from(memberTrade)
          .where(and(eq(memberTrade.id, id), which))
      )[0]
    const seen = await find(mineAt(memberId, at))
    const trade = seen ?? (how.ownList ? await find(readableAt(at)) : undefined)
    if (!trade) return no('not_found')
    const state = tradeState(trade, now)
    if (state !== 'open' && state !== 'accepted' && !how.ownList) return no('closed')
    if (trade.round !== round) return no(seen ? 'stale_round' : 'not_found')
    const side: TradeSide = trade.fromMemberId === memberId ? 'from' : 'to'
    const outcome = await run({
      tx,
      trade,
      side,
      at,
      state,
      sameServer: [...pair.values()].every((profile) => profile.server === trade.server),
      log: (kind) =>
        tx.insert(memberTradeEvent).values({ tradeId: id, memberId, kind, round, createdAt: at }),
      save: async (set) => {
        const read = side === 'from' ? { fromReadAt: at } : { toReadAt: at }
        await tx
          .update(memberTrade)
          .set({ ...set, ...read })
          .where(eq(memberTrade.id, id))
        return done(id)
      },
    })
    return seen || outcome.ok ? outcome : no('not_found')
  })
}

/** Las almas de la oferta que vale ahora, desde un lado. */
export const currentSides = async (tx: Tx, { id, round }: Trade, side: TradeSide): Promise<Sides> =>
  sidesOf(await itemsOf(tx, [id]), round, side)

/** Contesta con otra oferta: el turno pasa a la otra persona, con otros 3 días. */
export function counterOffer(
  db: Drizzle,
  memberId: string,
  id: string,
  offer: Offer & { round: number },
  clock: Clock,
): Promise<OfferOutcome> {
  const how = { clock, publishes: true }
  return withTrade(db, memberId, id, offer.round, how, async (turn) => {
    const { tx, trade, side, at } = turn
    if (trade.status !== 'open' || trade.turn !== side) return no('not_now')
    if (!turn.sameServer) return no('server_changed')
    const now = await currentSides(tx, trade, side)
    if (sameSouls(now.gives, offer.gives) && sameSouls(now.gets, offer.gets)) {
      return no('same_offer')
    }
    const other = side === 'from' ? trade.toProfileId : trade.fromProfileId
    const shown = await findListed(tx, { memberId, server: trade.server }, other, at)
    const missing = await unavailable(tx, trade, side, offer, shown !== undefined, at)
    if (missing) return no('souls_unavailable', { missing })
    const round = trade.round + 1
    await saveRound(tx, { id, round }, { memberId, side }, offer, at)
    return turn.save({
      round,
      turn: otherSide(side),
      expiresAt: new Date(at.getTime() + TURN_TTL_MS),
    })
  })
}

/** En qué queda cerrado con cada acción. Aceptar no lo cierra. */
const CLOSED_AS = { reject: 'rejected', withdraw: 'withdrawn', cancel: 'cancelled' } as const

/**
 * Acepta o rechaza la oferta, si le toca; retira la propia, si no le toca; o cancela un cambio
 * aceptado que nadie confirmó. Al aceptar, las almas de los dos quedan reservadas y empiezan los 7
 * días para hacerlo en el juego.
 */
export function changeTrade(
  db: Drizzle,
  memberId: string,
  id: string,
  { action, round }: { action: TradeAction; round: number },
  clock: Clock,
): Promise<OfferOutcome> {
  const how = { clock, publishes: action === 'accept' }
  return withTrade(db, memberId, id, round, how, async ({ tx, trade, side, at, ...turn }) => {
    const mine = trade.turn === side
    const allowed =
      action === 'cancel'
        ? trade.status === 'accepted' && !trade.fromConfirmedAt && !trade.toConfirmedAt
        : trade.status === 'open' && (action === 'withdraw' ? !mine : mine)
    if (!allowed) return no('not_now')
    if (action === 'accept') {
      if (!turn.sameServer) return no('server_changed')
      const { gives, gets } = await currentSides(tx, trade, side)
      const missing = {
        gives: await missingFrom(tx, trade, side, gives, at),
        gets: await missingFrom(tx, trade, otherSide(side), gets, at),
      }
      if (missing.gives.length + missing.gets.length > 0) {
        return no('souls_unavailable', { missing })
      }
    }
    await turn.log(action)
    return turn.save(
      action === 'accept'
        ? { status: 'accepted', expiresAt: new Date(at.getTime() + CONFIRM_TTL_MS) }
        : { status: CLOSED_AS[action], closedAt: at },
    )
  })
}

const SWEEP_BATCH = 200

/**
 * Borra los intercambios que ya no lee nadie, 7 días después de cerrarse o caducar, con su
 * conversación; lo que espera una revisión, como mucho 30 más. En tandas y sin esperar a filas que otro tiene ocupadas.
 */
export async function sweep(db: Drizzle, now: number): Promise<number> {
  const endedAt = sql`coalesce(${memberTrade.closedAt}, ${memberTrade.expiresAt})`
  const over = (time: number) => lte(endedAt, sql`${new Date(time).toISOString()}::timestamptz`)
  const gone = now - CLOSED_TRADE_MS
  const old = db
    .select({ id: memberTrade.id })
    .from(memberTrade)
    .where(and(over(gone), or(over(gone - REPORTED_WAIT_MS), sql`not ${awaitsReview}`)))
    .orderBy(endedAt)
    .limit(SWEEP_BATCH)
    .for('update', { skipLocked: true })
  const removed = await db
    .delete(memberTrade)
    .where(inArray(memberTrade.id, old))
    .returning({ id: memberTrade.id })
  return removed.length
}

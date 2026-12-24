import { eq, inArray } from '@payloadcms/db-postgres/drizzle'
import type { Payload } from 'payload'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import { deleteAccountData, exportAccountData } from '@/lib/members/account-data'
import {
  memberCommentBlock,
  memberMute,
  memberProfile,
  memberProgress,
  memberTrade,
  memberTradeChange,
  memberTradeEvent,
  memberTradeHold,
  memberTradeItem,
  memberTradeList,
  memberTradeReport,
} from '@/lib/members/schema'
import { CLOSED_TRADE_MS, tradeRateKeys } from '@/lib/trades/rules'

import { tradeFixtures, type Trader } from './fixtures/trades'
import { startPayload } from './payload'

// El intercambio de fixtures (C2) en «Descargar mis datos» y al eliminar la cuenta: sale todo lo del
// miembro y nada que diga quién es la otra persona ni qué escribió, y borrar la cuenta o el personaje
// borra sus intercambios sin tocar lo que tiene la otra persona.
const NOW = new Date('2027-01-15T12:00:00.000Z')
const AT = new Date('2027-01-14T10:00:00.000Z')

let payload: Payload
const db = () => payload.db.drizzle
const fixtures = tradeFixtures(() => payload, NOW)

beforeAll(async () => {
  payload = await startPayload()
})

afterAll(async () => {
  await fixtures.cleanup()
  await payload.destroy()
})

const remove = (who: Trader) =>
  deleteAccountData(db(), { memberId: who.id, email: who.email, rateKeys: tradeRateKeys(who.id) })

async function say(
  tradeId: string,
  who: Trader,
  body: string | null,
  values: Partial<typeof memberTradeEvent.$inferInsert> = {},
) {
  const [event] = await db()
    .insert(memberTradeEvent)
    .values({
      tradeId,
      memberId: who.id,
      kind: 'message',
      round: 1,
      body,
      createdAt: AT,
      ...values,
    })
    .returning()
  return event!
}

/** Un intercambio aceptado entre las dos, con dos rondas, mensajes, reportes y una confirmación. */
async function full(lin: Trader, kiwi: Trader) {
  const trade = await fixtures.trade(
    lin,
    kiwi,
    { from: [{ monsterId: 101, quantity: 1 }], to: [{ monsterId: 201, quantity: 2 }], round: 2 },
    { status: 'accepted', fromConfirmedAt: AT, createdAt: AT },
  )
  await db()
    .insert(memberTradeItem)
    .values({ tradeId: trade.id, round: 1, side: 'to', monsterId: 202, quantity: 1 })
  const offer = await say(trade.id, lin, 'Entro por la tarde', { kind: 'offer' })
  const theirs = await say(trade.id, kiwi, 'Mi teléfono es secreto')
  await db()
    .insert(memberTradeReport)
    .values([
      { tradeId: trade.id, reporterId: lin.id, reason: 'spam', createdAt: AT },
      { tradeId: trade.id, eventId: theirs.id, reporterId: lin.id, reason: 'other', createdAt: AT },
      // Quién reportó lo suyo no sale nunca.
      { tradeId: trade.id, eventId: offer.id, reporterId: kiwi.id, reason: 'offensive' },
    ])
  await db()
    .insert(memberTradeChange)
    .values([
      { tradeId: trade.id, profileId: lin.profile, monsterId: 101, before: 3, after: 2 },
      { tradeId: trade.id, profileId: kiwi.profile, monsterId: 777, before: 8, after: 9 },
    ])
  return { trade, offer, theirs }
}

describe('exportAccountData con los intercambios', () => {
  it('sin ninguno, listas vacías', async () => {
    const who = await fixtures.person('Sola', { listed: false })
    const data = await exportAccountData(db(), who.id, NOW)
    expect(data?.trades).toEqual({
      lists: [],
      held: [],
      trades: [],
      events: [],
      reports: [],
      changes: [],
    })
  })

  it('lleva lo suyo, desde su lado, y nada que diga quién es la otra persona', async () => {
    const lin = await fixtures.person('Lin')
    const kiwi = await fixtures.person('Kiwi')
    await db()
      .insert(memberTradeHold)
      .values([
        { profileId: lin.profile, monsterId: 103, quantity: 2 },
        { profileId: kiwi.profile, monsterId: 104, quantity: 1 },
      ])
    const { trade, offer, theirs } = await full(lin, kiwi)

    const data = await exportAccountData(db(), lin.id, NOW)

    expect(data?.trades).toEqual({
      lists: [{ profileId: lin.profile, listedAt: new Date(0).toISOString() }],
      held: [{ profileId: lin.profile, monsterId: 103, quantity: 2 }],
      trades: [
        {
          id: trade.id,
          profileId: lin.profile,
          server: 'Tal Kasha',
          startedByMe: true,
          status: 'accepted',
          round: 2,
          confirmedAt: AT.toISOString(),
          lastReadAt: null,
          createdAt: AT.toISOString(),
          expiresAt: trade.expiresAt.toISOString(),
          closedAt: null,
          souls: [
            { round: 1, give: false, monsterId: 202, quantity: 1 },
            { round: 2, give: true, monsterId: 101, quantity: 1 },
            { round: 2, give: false, monsterId: 201, quantity: 2 },
          ],
        },
      ],
      events: [
        {
          id: offer.id,
          tradeId: trade.id,
          kind: 'offer',
          round: 1,
          body: 'Entro por la tarde',
          hidden: false,
          createdAt: AT.toISOString(),
        },
      ],
      reports: expect.arrayContaining([
        { tradeId: trade.id, eventId: null, reason: 'spam', createdAt: AT.toISOString() },
        { tradeId: trade.id, eventId: theirs.id, reason: 'other', createdAt: AT.toISOString() },
      ]),
      changes: [
        {
          tradeId: trade.id,
          profileId: lin.profile,
          monsterId: 101,
          before: 3,
          after: 2,
          undoneAt: null,
        },
      ],
    })
    expect(data?.trades.reports).toHaveLength(2)

    const text = JSON.stringify(data)
    for (const secret of ['Mi teléfono es secreto', 'offensive', kiwi.id, kiwi.profile, 'Kiwi']) {
      expect(text).not.toContain(secret)
    }
  })

  it('quien recibió la oferta la ve desde el otro lado', async () => {
    const lin = await fixtures.person('Lin')
    const kiwi = await fixtures.person('Kiwi')
    await full(lin, kiwi)
    const [mine] = (await exportAccountData(db(), kiwi.id, NOW))!.trades.trades
    expect(mine).toMatchObject({ profileId: kiwi.profile, startedByMe: false, confirmedAt: null })
    expect(mine!.souls).toContainEqual({ round: 2, give: true, monsterId: 201, quantity: 2 })
    expect(mine!.souls).toContainEqual({ round: 2, give: false, monsterId: 101, quantity: 1 })
  })

  it('sin lo que ya no se puede leer: que siga guardado diría que alguien lo reportó', async () => {
    const lin = await fixtures.person('Lin')
    const kiwi = await fixtures.person('Kiwi')
    const { trade } = await full(lin, kiwi)
    const closed = { status: 'rejected' as const, closedAt: NOW }
    await db().update(memberTrade).set(closed).where(eq(memberTrade.id, trade.id))
    const exported = async (ms: number) =>
      (await exportAccountData(db(), kiwi.id, new Date(NOW.getTime() + CLOSED_TRADE_MS + ms)))!
        .trades
    const before = await exported(-1000)
    for (const part of ['trades', 'events', 'changes'] as const) {
      expect(before[part]).toHaveLength(1)
    }
    expect(await exported(1000)).toMatchObject({ trades: [], events: [], changes: [] })
  })

  it('uno que ya no puede ver por un bloqueo no sale, como en la web', async () => {
    const lin = await fixtures.person('Lin', { souls: { 1: 5 } })
    const kiwi = await fixtures.person('Kiwi', { souls: { 201: 5 } })
    await full(lin, kiwi)
    const exported = async () => (await exportAccountData(db(), kiwi.id, NOW))!.trades
    const before = await exported()
    await db().insert(memberMute).values({ memberId: lin.id, mutedId: kiwi.id })
    expect(await exported()).toMatchObject({ trades: [], events: [], changes: [] })
    await db().delete(memberMute).where(eq(memberMute.memberId, lin.id))
    expect(await exported()).toEqual(before)
    await db().insert(memberCommentBlock).values({ memberId: lin.id })
    expect((await exported()).trades).toEqual([])
  })

  it('dice cuáles de sus mensajes no se ven: el que ocultaron, y todos si lo bloquearon', async () => {
    const lin = await fixtures.person('Lin')
    const kiwi = await fixtures.person('Kiwi')
    const trade = await fixtures.trade(lin, kiwi, {})
    await say(trade.id, lin, 'Se ve')
    await say(trade.id, lin, 'Oculto', { hiddenBy: '1' })
    const mine = async () =>
      Object.fromEntries(
        (await exportAccountData(db(), lin.id, NOW))!.trades.events.map((one) => [
          one.body,
          one.hidden,
        ]),
      )
    expect(await mine()).toEqual({ 'Se ve': false, Oculto: true })
    await db().insert(memberCommentBlock).values({ memberId: lin.id })
    expect(await mine()).toEqual({ 'Se ve': true, Oculto: true })
  })
})

describe('eliminar la cuenta o el personaje con intercambios', () => {
  const left = async (tradeId: string) => {
    const tables = [memberTradeItem, memberTradeEvent, memberTradeReport, memberTradeChange]
    const rows = await Promise.all(
      tables.map((table) => db().select().from(table).where(eq(table.tradeId, tradeId))),
    )
    const trades = await db().select().from(memberTrade).where(eq(memberTrade.id, tradeId))
    return trades.length + rows.flat().length
  }

  it('borra el intercambio con todo, aunque esté reportado, y no toca lo de la otra persona', async () => {
    const lin = await fixtures.person('Lin')
    const kiwi = await fixtures.person('Kiwi', { souls: { 201: 5 } })
    await db().insert(memberTradeHold).values({ profileId: lin.profile, monsterId: 1, quantity: 1 })
    const { trade } = await full(lin, kiwi)
    expect(await left(trade.id)).toBeGreaterThan(5)

    expect(await remove(lin)).toBe(true)

    expect(await left(trade.id)).toBe(0)
    const profiles = [lin.profile, kiwi.profile]
    const lists = await db()
      .select({ id: memberTradeList.profileId })
      .from(memberTradeList)
      .where(inArray(memberTradeList.profileId, profiles))
    expect(lists).toEqual([{ id: kiwi.profile }])
    expect(
      await db().select().from(memberTradeHold).where(inArray(memberTradeHold.profileId, profiles)),
    ).toEqual([])
    const [soul] = await db()
      .select({ value: memberProgress.value })
      .from(memberProgress)
      .where(eq(memberProgress.profileId, kiwi.profile))
    expect(soul?.value).toEqual({ n: 5 })
  })

  it('borrar un personaje borra sus intercambios', async () => {
    const lin = await fixtures.person('Lin')
    const kiwi = await fixtures.person('Kiwi')
    const { trade } = await full(lin, kiwi)
    await db().delete(memberProfile).where(eq(memberProfile.id, kiwi.profile))
    expect(await left(trade.id)).toBe(0)
  })

  it('dos cuentas con intercambios entre ellas se eliminan a la vez', async () => {
    for (let round = 0; round < 5; round++) {
      const lin = await fixtures.person('Lin')
      const kiwi = await fixtures.person('Kiwi')
      // Uno en cada sentido: cada borrado llega a los dos en distinto orden.
      const { trade } = await full(lin, kiwi)
      await db()
        .update(memberTrade)
        .set({ status: 'done', closedAt: NOW })
        .where(eq(memberTrade.id, trade.id))
      await full(kiwi, lin)
      expect(await Promise.all([remove(lin), remove(kiwi)])).toEqual([true, true])
    }
  })
})

describe('las tablas de los intercambios', () => {
  it('un solo intercambio en marcha entre dos personajes, lo empiece quien lo empiece', async () => {
    const lin = await fixtures.person('Lin')
    const kiwi = await fixtures.person('Kiwi')
    const bruma = await fixtures.person('Bruma')
    const first = await fixtures.trade(lin, kiwi, {})
    await expect(fixtures.trade(lin, kiwi, {})).rejects.toThrow()
    await expect(fixtures.trade(kiwi, lin, {}, { status: 'accepted' })).rejects.toThrow()
    await fixtures.trade(lin, bruma, {})
    await db()
      .update(memberTrade)
      .set({ status: 'done', closedAt: NOW })
      .where(eq(memberTrade.id, first.id))
    await fixtures.trade(kiwi, lin, {})
  })

  it('un miembro reporta una sola vez a la persona y una vez cada mensaje', async () => {
    const lin = await fixtures.person('Lin')
    const kiwi = await fixtures.person('Kiwi')
    const trade = await fixtures.trade(lin, kiwi, {})
    const message = await say(trade.id, kiwi, 'Hola')
    const report = (eventId: string | null) =>
      db()
        .insert(memberTradeReport)
        .values({ tradeId: trade.id, eventId, reporterId: lin.id, reason: 'spam' })
    await report(null)
    await report(message.id)
    await expect(report(null)).rejects.toThrow()
    await expect(report(message.id)).rejects.toThrow()
  })
})

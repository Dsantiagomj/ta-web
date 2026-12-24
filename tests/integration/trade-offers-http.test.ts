import { randomUUID } from 'node:crypto'

import { and, asc, eq, inArray, sql } from '@payloadcms/db-postgres/drizzle'
import { testUtils } from 'better-auth/plugins'
import type { Payload } from 'payload'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'

import { lockMemberComments } from '@/lib/comments/store'
import { deleteAccountData } from '@/lib/members/account-data'
import { takeLimit } from '@/lib/members/account-http'
import { createMemberAuth } from '@/lib/members/auth'
import { writeEntries } from '@/lib/members/progress'
import {
  memberCommentBlock,
  memberEntitlement,
  memberMute,
  memberProfile,
  memberProgress,
  memberTrade,
  memberTradeEvent,
  memberTradeHold,
  memberTradeItem,
  memberTradeList,
} from '@/lib/members/schema'
import {
  handleCounterOffer,
  handleMyTrades,
  handleOffer,
  handleTrade,
  handleTradePerson,
  handleTradeState,
  type TradeDeps,
} from '@/lib/trades/http'
import { myTrades, type TradeCard, type TradeDetail } from '@/lib/trades/mine'
import { sweep } from '@/lib/trades/offers'
import {
  CLOSED_TRADE_MS,
  CONFIRM_TTL_MS,
  MAX_OPEN_TRADES,
  OFFER_NOTE_MAX_CHARS,
  TRADE_LIMITS,
  tradeOffersKey,
  TURN_TTL_MS,
} from '@/lib/trades/rules'

import { tradeFixtures, type Souls, type Trader } from './fixtures/trades'
import { startPayload } from './payload'

// Ofrecer, contraofertar, aceptar y cerrar un cambio de almas (C2) por HTTP, con sesiones reales: qué
// puede hacer cada una de las dos personas y qué pasa cuando lo hacen a la vez.
const ORIGIN = 'http://localhost:3000'
const ENV = {
  BETTER_AUTH_SECRET: 'secreto-de-pruebas-de-integracion-de-miembros-0123456789',
  BETTER_AUTH_URL: ORIGIN,
  MEMBERS_ENABLED: '1',
  TRADES_ENABLED: '1',
}
const SOULS = [101, 102, 103, 104, 105]
const NOW = new Date()
const LATER = (ms: number) => ({ now: () => NOW.getTime() + ms })
const MISSING = { status: 404, body: { error: 'not_found' } }

let payload: Payload
const db = () => payload.db.drizzle
const withSessions = () => createMemberAuth(db(), { env: ENV, plugins: [testUtils()] })
let auth: ReturnType<typeof withSessions>
const fixtures = tradeFixtures(() => payload, NOW)

beforeAll(async () => {
  payload = await startPayload()
  auth = withSessions()
})
beforeEach(async () => {
  await db().delete(memberTradeList)
})
afterAll(async () => {
  await fixtures.cleanup()
  await payload.destroy()
})

const deps = (extra: Partial<TradeDeps> = {}): TradeDeps => ({
  auth,
  db: db(),
  env: ENV,
  now: () => NOW.getTime(),
  souls: async () => SOULS,
  ...extra,
})

const sessions = new Map<string, Promise<Headers>>()
const headersOf = (who: Trader): Promise<Headers> => {
  const known =
    sessions.get(who.id) ??
    auth.$context.then(({ test }) => test.getAuthHeaders({ userId: who.id }))
  sessions.set(who.id, known)
  return known
}
async function request(who: Trader | null, path: string, body?: unknown, origin = ORIGIN) {
  const headers = new Headers(who ? await headersOf(who) : undefined)
  if (body === undefined) return new Request(`${ORIGIN}/api/intercambios${path}`, { headers })
  headers.set('content-type', 'application/json')
  headers.set('origin', origin)
  const init = { method: 'POST', headers, body: JSON.stringify(body) }
  return new Request(`${ORIGIN}/api/intercambios${path}`, init)
}

type Body = {
  id?: string
  error?: string
  missing?: unknown
  trade?: TradeDetail
  trades?: TradeCard[]
}
const answer = async (response: Response) => ({
  status: response.status,
  body: (await response.json()) as Body,
})
type Extra = Partial<TradeDeps>
type Order = { gives?: Souls; gets?: Souls; note?: unknown }
const side = (souls: Souls) =>
  Object.entries(souls).map(([id, quantity]) => ({ monsterId: Number(id), quantity }))
const sides = ({ gives = { 101: 1 }, gets = { 102: 1 }, note }: Order) => ({
  gives: side(gives),
  gets: side(gets),
  ...(note !== undefined && { note }),
})
const offer = async (who: Trader, to: Trader | string, order: Order = {}, extra: Extra = {}) => {
  const body = {
    profileId: who.profile,
    to: typeof to === 'string' ? to : to.profile,
    ...sides(order),
  }
  return answer(await handleOffer(await request(who, '', body), deps(extra)))
}
const counter = async (
  who: Trader,
  id: string,
  round: number,
  order: Order = {},
  extra: Extra = {},
) =>
  answer(
    await handleCounterOffer(
      await request(who, `/${id}/oferta`, { round, ...sides(order) }),
      id,
      deps(extra),
    ),
  )
const act = async (who: Trader, id: string, action: string, round = 1, extra: Extra = {}) =>
  answer(
    await handleTradeState(await request(who, `/${id}/estado`, { round, action }), id, deps(extra)),
  )
const read = async (who: Trader, id: string, extra: Extra = {}) =>
  answer(await handleTrade(await request(who, `/${id}`), id, deps(extra)))
const mine = async (who: Trader, extra: Extra = {}) =>
  (await answer(await handleMyTrades(await request(who, ''), deps(extra)))).body.trades!

const row = async (id: string) =>
  (await db().select().from(memberTrade).where(eq(memberTrade.id, id)))[0]
const kinds = async (id: string) =>
  (
    await db()
      .select({ kind: memberTradeEvent.kind })
      .from(memberTradeEvent)
      .where(eq(memberTradeEvent.tradeId, id))
      .orderBy(asc(memberTradeEvent.round), asc(memberTradeEvent.createdAt))
  ).map((event) => event.kind)
const tradesOf = (who: Trader) =>
  db().select().from(memberTrade).where(eq(memberTrade.fromMemberId, who.id))
const progressOf = (...people: Trader[]) =>
  db()
    .select()
    .from(memberProgress)
    .where(
      inArray(
        memberProgress.profileId,
        people.map((one) => one.profile),
      ),
    )
    .orderBy(memberProgress.profileId, memberProgress.key)
const setCount = (who: Trader, soul: number, n: number) =>
  db()
    .update(memberProgress)
    .set({ value: { n } })
    .where(and(eq(memberProgress.profileId, who.profile), eq(memberProgress.key, String(soul))))
const endPremium = (who: Trader) =>
  db().delete(memberEntitlement).where(eq(memberEntitlement.memberId, who.id))

/** Lin da el 101 y Kiwi el 102, los dos con Premium y publicados. */
async function pair(lin: Souls = { 101: 2, 103: 3 }, kiwi: Souls = { 102: 2, 104: 3 }) {
  return Promise.all([
    fixtures.person('Lin', { souls: lin }),
    fixtures.person('Kiwi', { souls: kiwi }),
  ] as const)
}
/** Una oferta de Lin a Kiwi, esperando respuesta. */
async function open(order: Order = {}) {
  const [lin, kiwi] = await pair()
  const made = await offer(lin, kiwi, order)
  expect(made.status).toBe(201)
  return { lin, kiwi, id: made.body.id! }
}
async function accepted() {
  const trade = await open()
  expect((await act(trade.kiwi, trade.id, 'accept')).status).toBe(200)
  return trade
}

/** Quién espera a un cerrojo ahora mismo en esta base. */
async function untilWaiting(n: number) {
  await expect
    .poll(
      async () => {
        const { rows } = await db().execute(
          sql`select count(*)::int as n from pg_stat_activity
            where datname = current_database() and wait_event_type = 'Lock'`,
        )
        return (rows as { n: number }[])[0]!.n
      },
      { timeout: 10_000, interval: 20 },
    )
    .toBeGreaterThanOrEqual(n)
}
/**
 * Hace que esas peticiones se encuentren de verdad: todas esperan al mismo personaje, y se sueltan a
 * la vez. `meanwhile` pasa mientras esperan.
 */
async function together<T>(
  profileId: string,
  calls: (() => Promise<T>)[],
  meanwhile?: () => unknown,
): Promise<T[]> {
  let running: Promise<T>[] = []
  await db().transaction(async (tx) => {
    await tx
      .select({ id: memberProfile.id })
      .from(memberProfile)
      .where(eq(memberProfile.id, profileId))
      .for('update')
    running = calls.map((call) => call())
    await untilWaiting(calls.length)
    await meanwhile?.()
  })
  return Promise.all(running)
}

const ID = randomUUID()
describe.each([
  ['GET', '', undefined, handleMyTrades],
  ['GET', '/x', undefined, (one: Request, extra: TradeDeps) => handleTrade(one, ID, extra)],
  ['POST', '', { to: ID, ...sides({}) }, handleOffer],
  [
    'POST',
    '/x/oferta',
    { round: 1, ...sides({}) },
    (one: Request, extra: TradeDeps) => handleCounterOffer(one, ID, extra),
  ],
  [
    'POST',
    '/x/estado',
    { round: 1, action: 'accept' },
    (one: Request, extra: TradeDeps) => handleTradeState(one, ID, extra),
  ],
] as const)('lo que comparten todas: %s %s', (method, path, body, call) => {
  it('apagado no existe, y sin sesión no se sabe nada', async () => {
    const lin = await fixtures.person('Lin')
    const off = deps({ env: { ...ENV, TRADES_ENABLED: undefined } })
    expect((await call(await request(lin, path, body), off)).status).toBe(404)
    const nobody = await call(await request(null, path, body), deps())
    expect(nobody.status).toBe(401)
    expect(nobody.headers.get('cache-control')).toBe('private, no-store')
  })

  it.runIf(method === 'POST')('no acepta otro origen ni un campo de más', async () => {
    const lin = await fixtures.person('Lin')
    const elsewhere = await request(lin, path, body, 'https://otro.example')
    expect((await call(elsewhere, deps())).status).toBe(403)
    const extra = await request(lin, path, { ...body, memberId: 'otra' })
    expect((await call(extra, deps())).status).toBe(400)
  })
})

describe('POST /api/intercambios', () => {
  it('ofrece un cambio: cada uno lo ve desde su lado y le toca a la otra persona', async () => {
    const [lin, kiwi] = await pair()
    const before = await progressOf(lin, kiwi)
    const made = await offer(lin, kiwi, {
      gives: { 103: 2, 101: 1 },
      gets: { 102: 1 },
      note: '  Hoy a las 9  ',
    })
    expect(made.status).toBe(201)
    const { id } = made.body
    const trade = {
      id,
      server: 'Tal Kasha',
      person: {
        id: kiwi.profile,
        name: 'Kiwi',
        breed: expect.any(String),
        head: expect.any(String),
      },
      me: { id: lin.profile, name: 'Lin', breed: expect.any(String), head: expect.any(String) },
      state: 'open',
      turn: 'them',
      confirmed: { me: false, them: false },
      round: 1,
      gives: [
        { monsterId: 101, quantity: 1 },
        { monsterId: 103, quantity: 2 },
      ],
      gets: [{ monsterId: 102, quantity: 1 }],
      expiresAt: new Date(NOW.getTime() + TURN_TTL_MS).toISOString(),
      changedAt: NOW.toISOString(),
      unread: false,
    }
    expect(made.body.trade).toEqual({
      ...trade,
      missing: { gives: [], gets: [] },
      changes: [],
      canUndo: false,
      seenAt: NOW.toISOString(),
      reported: false,
      rounds: [{ round: 1, gives: trade.gives, gets: trade.gets }],
      events: [
        {
          id: expect.any(String),
          kind: 'offer',
          round: 1,
          by: 'me',
          body: 'Hoy a las 9',
          at: NOW.toISOString(),
          reported: false,
        },
      ],
      before: null,
    })
    expect(await mine(lin)).toEqual([trade])
    const theirs = {
      person: trade.me,
      me: trade.person,
      turn: 'me',
      gives: trade.gets,
      gets: trade.gives,
      unread: true,
    }
    expect(await mine(kiwi)).toEqual([{ ...trade, ...theirs }])
    expect((await read(kiwi, id!)).body.trade).toMatchObject({
      ...theirs,
      events: [{ by: 'them', body: 'Hoy a las 9' }],
    })
    // Ofrecer no cambia las almas de nadie, ni las reserva.
    expect(await progressOf(lin, kiwi)).toEqual(before)
    expect((await offer(await fixtures.person('Nox', { souls: { 101: 2 } }), kiwi)).status).toBe(
      201,
    )
  })

  it('una respuesta no dice la cuenta ni el correo de nadie', async () => {
    const { lin, kiwi, id } = await open()
    const told = JSON.stringify([await mine(lin), await read(lin, id), await read(kiwi, id)])
    for (const who of [lin, kiwi]) {
      expect(told).not.toContain(who.id)
      expect(told).not.toContain('Cuenta de')
    }
  })

  it('una cuenta gratis ofrece cualquier alma marcada, sin contador que mirar', async () => {
    const kiwi = await fixtures.person('Kiwi', { souls: { 102: 2 } })
    const lin = await fixtures.person('Lin', { premium: false, listed: false, souls: { 101: 1 } })
    expect((await offer(lin, kiwi, { gives: { 101: 3 } })).status).toBe(201)
    const nox = await fixtures.person('Nox', { premium: false, listed: false, souls: { 103: 1 } })
    expect(await offer(nox, kiwi)).toMatchObject({
      status: 409,
      body: { error: 'souls_unavailable', missing: { gives: [101], gets: [] } },
    })
  })

  it('con Premium no se ofrece la única, ni la que uno se guarda, ni más de las que sobran', async () => {
    const [lin, kiwi] = await pair({ 101: 1, 103: 3 }, { 102: 2 })
    const lack = (gives: number[], gets: number[]) => ({
      status: 409,
      body: { error: 'souls_unavailable', missing: { gives, gets } },
    })
    expect(await offer(lin, kiwi)).toEqual(lack([101], []))
    expect(await offer(lin, kiwi, { gives: { 103: 3 } })).toEqual(lack([103], []))
    expect(await offer(lin, kiwi, { gives: { 103: 2 }, gets: { 102: 2 } })).toEqual(lack([], [102]))
    await db()
      .insert(memberTradeHold)
      .values({ profileId: lin.profile, monsterId: 103, quantity: 1 })
    expect(await offer(lin, kiwi, { gives: { 103: 2 } })).toEqual(lack([103], []))
    expect(await tradesOf(lin)).toEqual([])
  })

  it.each([
    ['uno que no existe', async () => randomUUID()],
    ['algo que no es un id', async () => 'nada'],
    ['uno que no publica', async () => fixtures.person('P', { listed: false, souls: { 102: 2 } })],
    [
      'uno de otro servidor',
      async () => fixtures.person('P', { server: 'Dakal', souls: { 102: 2 } }),
    ],
    ['uno sin Premium', async () => fixtures.person('P', { premium: false, souls: { 102: 2 } })],
  ])('a quien no sale en las listas, como a quien no existe: %s', async (_, who) => {
    const lin = await fixtures.person('Lin', { souls: { 101: 2 } })
    expect(await offer(lin, await who())).toEqual(MISSING)
  })

  it('ni a otro personaje propio, ni con el personaje de otra persona', async () => {
    const [lin, kiwi] = await pair()
    const other = await fixtures.character(lin.id, 'La otra', { listed: true, souls: { 102: 2 } })
    expect(await offer(lin, other)).toEqual(MISSING)
    const nox = await fixtures.person('Nox', { souls: { 101: 2 } })
    expect(await offer({ ...nox, profile: lin.profile }, kiwi)).toEqual(MISSING)
  })

  it('ni entre dos con un bloqueo, lo pusiera quien lo pusiera', async () => {
    const [lin, kiwi] = await pair()
    await db().insert(memberMute).values({ memberId: kiwi.id, mutedId: lin.id })
    expect(await offer(lin, kiwi)).toEqual(MISSING)
    expect(await offer(kiwi, lin, { gives: { 102: 1 }, gets: { 101: 1 } })).toEqual(MISSING)
  })

  it('quien está bloqueado por el panel no ofrece ni recibe ofertas', async () => {
    const [lin, kiwi] = await pair()
    await db().insert(memberCommentBlock).values({ memberId: lin.id })
    expect(await offer(lin, kiwi)).toEqual({ status: 403, body: { error: 'blocked' } })
    expect(await offer(kiwi, lin, { gives: { 102: 1 }, gets: { 101: 1 } })).toEqual(MISSING)
  })

  it('tampoco si lo bloquean mientras se manda', async () => {
    const [lin, kiwi] = await pair()
    let late: ReturnType<typeof offer> | undefined
    await db().transaction(async (tx) => {
      await lockMemberComments(tx, lin.id)
      late = offer(lin, kiwi)
      await untilWaiting(1)
      await tx.insert(memberCommentBlock).values({ memberId: lin.id })
    })
    expect(await late).toEqual({ status: 403, body: { error: 'blocked' } })
    expect(await tradesOf(lin)).toEqual([])
  })

  it('pide clase y servidor', async () => {
    const [lin, kiwi] = await pair()
    const set = (values: Partial<typeof memberProfile.$inferInsert>) =>
      db().update(memberProfile).set(values).where(eq(memberProfile.id, lin.profile))
    await set({ server: null })
    expect((await offer(lin, kiwi)).body).toEqual({ error: 'server_required' })
    await set({ breedId: null })
    expect((await offer(lin, kiwi)).body).toEqual({ error: 'character_required' })
  })

  it('a quien no puede ver le responde como a un inventado, también sin servidor o con un bloqueo', async () => {
    const [lin, kiwi] = await pair()
    const both = async () => {
      const [hidden, invented] = [await offer(lin, kiwi), await offer(lin, randomUUID())]
      expect(hidden).toEqual(invented)
      return hidden.body.error
    }
    await db().insert(memberMute).values({ memberId: kiwi.id, mutedId: lin.id })
    expect(await both()).toBe('not_found')
    const set = (values: Partial<typeof memberProfile.$inferInsert>) =>
      db().update(memberProfile).set(values).where(eq(memberProfile.id, lin.profile))
    await set({ server: null })
    expect(await both()).toBe('server_required')
    await set({ breedId: null })
    expect(await both()).toBe('character_required')
    await db().insert(memberCommentBlock).values({ memberId: lin.id })
    expect(await both()).toBe('blocked')
  })

  it.each([
    ['sin nada que dar', { gives: {} }],
    ['sin nada que pedir', { gets: {} }],
    ['un alma que no es de la lista', { gives: { 999: 1 } }],
    ['ninguna de un alma', { gives: { 101: 0 } }],
    ['un mensaje que no es texto', { note: 7 }],
    ['un mensaje demasiado largo', { note: 'a'.repeat(OFFER_NOTE_MAX_CHARS + 1) }],
  ])('no vale %s', async (_, order) => {
    const [lin, kiwi] = await pair()
    expect(await offer(lin, kiwi, order)).toEqual({ status: 400, body: { error: 'bad_request' } })
  })

  it('un mensaje en blanco es no decir nada', async () => {
    const { lin, id } = await open({ note: ' \n ' })
    expect((await read(lin, id)).body.trade!.events[0]!.body).toBeNull()
  })

  it('uno en marcha por pareja de personajes, lo empiece quien lo empiece', async () => {
    const { lin, kiwi, id } = await open()
    const again = await offer(lin, kiwi, { gives: { 103: 1 } })
    expect(again).toMatchObject({ status: 409, body: { error: 'already_open', trade: { id } } })
    const back = await offer(kiwi, lin, { gives: { 102: 1 }, gets: { 103: 1 } })
    expect(back).toMatchObject({ status: 409, body: { error: 'already_open', trade: { id } } })
    // Con otro personaje es otro cambio.
    const other = await fixtures.character(lin.id, 'La otra', { souls: { 101: 2 } })
    expect((await offer({ ...lin, profile: other }, kiwi)).status).toBe(201)
  })

  it('caducado deja hacer otro, y queda cerrado desde que caducó', async () => {
    const { lin, kiwi, id } = await open()
    expect((await offer(lin, kiwi, {}, LATER(TURN_TTL_MS - 1))).body.error).toBe('already_open')
    expect(
      (await offer(kiwi, lin, { gives: { 102: 1 }, gets: { 101: 1 } }, LATER(TURN_TTL_MS))).status,
    ).toBe(201)
    expect(await row(id)).toMatchObject({
      status: 'expired',
      closedAt: new Date(NOW.getTime() + TURN_TTL_MS),
    })
  })

  it('dos personas que se ofrecen a la vez se quedan con uno solo', async () => {
    const [lin, kiwi] = await pair()
    const made = await together(kiwi.profile, [
      () => offer(lin, kiwi),
      () => offer(kiwi, lin, { gives: { 102: 1 }, gets: { 101: 1 } }),
    ])
    expect(made.map((one) => one.status).sort()).toEqual([201, 409])
    expect(made.find((one) => one.status === 409)!.body.error).toBe('already_open')
  })

  it('no más ofertas esperando de las que caben: las que le hacen no cuentan', async () => {
    const lin = await fixtures.person('Lin', { souls: { 101: 2, 102: 2 } })
    const people = await Promise.all(
      Array.from({ length: MAX_OPEN_TRADES + 1 }, (_, i) =>
        fixtures.person(`P${i}`, { souls: { 102: 2, 101: 2 } }),
      ),
    )
    const [last, ...rest] = people
    expect((await offer(last!, lin)).status).toBe(201)
    const nox = await fixtures.person('Nox', { souls: { 102: 2 } })
    // A la vez: se cuentan de una en una.
    const made = await Promise.all([...rest, nox].map((who) => offer(lin, who)))
    expect(made.filter((one) => one.status === 201)).toHaveLength(MAX_OPEN_TRADES)
    expect(made.filter((one) => one.status === 409)).toEqual([
      { status: 409, body: { error: 'too_many_open' } },
    ])
    // Una caducada deja su sitio.
    const [free] = made.flatMap((one, i) => (one.status === 409 ? [[...rest, nox][i]!] : []))
    expect((await offer(lin, free!, {}, LATER(TURN_TTL_MS))).status).not.toBe(409)
  })

  it('no más ofertas al día de las que tocan, y la que no salió no gasta', async () => {
    const [lin, kiwi] = await pair()
    expect((await offer(lin, kiwi, { gives: { 105: 1 } })).status).toBe(409)
    for (let i = 0; i < TRADE_LIMITS.offer.max; i += 1) {
      const { body } = await offer(lin, kiwi)
      expect((await act(lin, body.id!, 'withdraw')).status).toBe(200)
    }
    expect(await offer(lin, kiwi)).toEqual({ status: 429, body: { error: 'offer_limit' } })
  })
})

describe('GET /api/intercambios/[id]', () => {
  it('otra persona, un id inventado y algo que no es un id responden lo mismo', async () => {
    const { id } = await open()
    const nox = await fixtures.person('Nox', { souls: { 101: 2, 102: 2 } })
    expect(await read(nox, id)).toEqual(MISSING)
    expect(await read(nox, randomUUID())).toEqual(MISSING)
    expect(await read(nox, 'nada')).toEqual(MISSING)
    expect(await mine(nox)).toEqual([])
    for (const action of ['accept', 'reject', 'withdraw', 'cancel']) {
      expect(await act(nox, id, action)).toEqual(MISSING)
    }
    expect(await counter(nox, id, 1)).toEqual(MISSING)
    expect(await row(id)).toMatchObject({ status: 'open', round: 1 })
  })

  it('con un bloqueo entre los dos deja de existir para ambos, y nadie puede cambiarlo', async () => {
    const { lin, kiwi, id } = await open()
    await db().insert(memberMute).values({ memberId: lin.id, mutedId: kiwi.id })
    for (const who of [lin, kiwi]) {
      expect(await read(who, id)).toEqual(MISSING)
      expect(await mine(who)).toEqual([])
    }
    expect(await act(kiwi, id, 'accept')).toEqual(MISSING)
    expect(await counter(kiwi, id, 1, { gives: { 104: 1 }, gets: { 101: 1 } })).toEqual(MISSING)
    expect(await row(id)).toMatchObject({ status: 'open', round: 1 })
  })

  it('un bloqueo que llega mientras se acepta gana', async () => {
    const { lin, kiwi, id } = await open()
    const [late] = await together(lin.profile, [() => act(kiwi, id, 'accept')], () =>
      db().insert(memberMute).values({ memberId: lin.id, mutedId: kiwi.id }),
    )
    expect(late).toEqual(MISSING)
    expect(await row(id)).toMatchObject({ status: 'open' })
  })

  it('el de alguien que bloqueó el panel deja de existir para la otra persona', async () => {
    const { lin, kiwi, id } = await open()
    await db().insert(memberCommentBlock).values({ memberId: lin.id })
    expect(await read(kiwi, id)).toEqual(MISSING)
    expect((await read(lin, id)).status).toBe(200)
    expect((await act(lin, id, 'withdraw')).status).toBe(200)
  })

  it('dice qué almas ya no están, de cada lado, mientras espera respuesta', async () => {
    const { lin, kiwi, id } = await open()
    await setCount(lin, 101, 1)
    expect((await read(lin, id)).body.trade!.missing).toEqual({ gives: [101], gets: [] })
    expect((await read(kiwi, id)).body.trade!.missing).toEqual({ gives: [], gets: [101] })
    await act(lin, id, 'withdraw')
    expect((await read(lin, id)).body.trade!.missing).toEqual({ gives: [], gets: [] })
  })

  it('un mensaje oculto no se lee', async () => {
    const { kiwi, id } = await open({ note: 'Algo feo' })
    await db()
      .update(memberTradeEvent)
      .set({ hiddenBy: 'moderator' })
      .where(eq(memberTradeEvent.tradeId, id))
    expect((await read(kiwi, id)).body.trade!.events).toMatchObject([{ kind: 'offer', body: null }])
  })

  it('cerrado o caducado se lee 7 días más', async () => {
    const { lin, kiwi, id } = await open()
    const expired = await read(lin, id, LATER(TURN_TTL_MS))
    expect(expired.body.trade).toMatchObject({ state: 'expired', turn: null })
    const last = TURN_TTL_MS + CLOSED_TRADE_MS
    expect((await read(lin, id, LATER(last - 1))).status).toBe(200)
    expect(await read(lin, id, LATER(last))).toEqual(MISSING)
    await act(kiwi, id, 'reject')
    expect((await mine(lin, LATER(CLOSED_TRADE_MS - 1))).map((one) => one.state)).toEqual([
      'rejected',
    ])
    expect(await mine(lin, LATER(CLOSED_TRADE_MS))).toEqual([])
  })

  it('en la lista, los que siguen van antes que los cerrados', async () => {
    const { lin, kiwi, id } = await open()
    const nox = await fixtures.person('Nox', { souls: { 102: 2 } })
    const second = (await offer(lin, nox, {}, LATER(1000))).body.id!
    await act(kiwi, id, 'reject', 1, LATER(2000))
    expect((await mine(lin, LATER(3000))).map((one) => one.id)).toEqual([second, id])
  })
})

describe('una lista que no cabe entera', () => {
  it('trae primero los que esperan su respuesta, y dice que hay más', async () => {
    const { lin, kiwi, id } = await open()
    const [nox, tam] = await Promise.all(
      ['Nox', 'Tam'].map((name) => fixtures.person(name, { souls: { 101: 2, 102: 2 } })),
    )
    // El más viejo es el que espera a Lin; lo último que se movió, un cambio cerrado.
    const waits = (await offer(nox!, lin, { gives: { 102: 1 }, gets: { 101: 1 } })).body.id!
    const other = (await offer(lin, tam!, {}, LATER(1000))).body.id!
    await act(kiwi, id, 'reject', 1, LATER(2000))
    const page = async (limit: number) => {
      const { trades, more } = await myTrades(db(), lin.id, new Date(NOW.getTime() + 3000), limit)
      return { ids: trades.map((one) => one.id), more }
    }
    expect(await page(1)).toEqual({ ids: [waits], more: true })
    expect(await page(2)).toEqual({ ids: [waits, other], more: true })
    expect(await page(3)).toEqual({ ids: [waits, other, id], more: false })
  })
})

describe('POST /api/intercambios/[id]/oferta', () => {
  it('contesta con otra: pasa el turno, vuelven a contar los 3 días y se ve qué cambió', async () => {
    const { lin, kiwi, id } = await open()
    const later = LATER(60_000)
    const made = await counter(
      kiwi,
      id,
      1,
      { gives: { 102: 1 }, gets: { 101: 1, 103: 1 }, note: '¿Y esta?' },
      later,
    )
    expect(made).toMatchObject({
      status: 200,
      body: {
        id,
        trade: {
          state: 'open',
          turn: 'them',
          round: 2,
          expiresAt: new Date(NOW.getTime() + 60_000 + TURN_TTL_MS).toISOString(),
        },
      },
    })
    const { trade } = (await read(lin, id, later)).body
    expect(trade).toMatchObject({
      turn: 'me',
      unread: true,
      gives: side({ 101: 1, 103: 1 }),
      gets: side({ 102: 1 }),
      rounds: [
        { round: 1, gives: side({ 101: 1 }), gets: side({ 102: 1 }) },
        { round: 2, gives: side({ 101: 1, 103: 1 }), gets: side({ 102: 1 }) },
      ],
      events: [
        { kind: 'offer', round: 1, by: 'me' },
        { kind: 'counter', round: 2, by: 'them', body: '¿Y esta?' },
      ],
    })
    // Y vuelta: ahora contesta quien empezó.
    expect((await act(lin, id, 'accept', 2, later)).body.trade).toMatchObject({ state: 'accepted' })
  })

  it('solo quien tiene el turno, a la ronda que vio, y cambiando algo', async () => {
    const { lin, kiwi, id } = await open()
    const other = { gives: { 104: 1 }, gets: { 101: 1 } }
    expect((await counter(lin, id, 1, { gives: { 103: 1 } })).body.error).toBe('not_now')
    expect(await counter(kiwi, id, 1, { gives: { 102: 1 }, gets: { 101: 1 } })).toMatchObject({
      status: 409,
      body: { error: 'same_offer' },
    })
    expect((await counter(kiwi, id, 1, other)).status).toBe(200)
    // Dos veces la misma, por un doble clic: la segunda ve la que hay.
    expect(await counter(kiwi, id, 1, other)).toMatchObject({
      status: 409,
      body: { error: 'stale_round', trade: { round: 2, gives: side({ 104: 1 }) } },
    })
    expect(await kinds(id)).toEqual(['offer', 'counter'])
  })

  it('no ofrece lo que no sobra, ni pide a quien publica lo que ya no ofrece', async () => {
    const { kiwi, id } = await open()
    expect(await counter(kiwi, id, 1, { gives: { 104: 3 }, gets: { 103: 3 } })).toMatchObject({
      status: 409,
      body: { error: 'souls_unavailable', missing: { gives: [104], gets: [103] } },
    })
    expect(await row(id)).toMatchObject({ round: 1, turn: 'to' })
  })

  it('no sirve para averiguar qué tiene quien no publica su lista', async () => {
    const [lin, kiwi] = await pair()
    const id = (await offer(lin, kiwi)).body.id!
    await db().delete(memberTradeList).where(eq(memberTradeList.profileId, lin.profile))
    // Lin no tiene la 105: se manda igual, y es quien la ve faltar.
    const asked = await counter(kiwi, id, 1, { gives: { 102: 1 }, gets: { 105: 1 } })
    expect(asked).toMatchObject({ status: 200, body: { trade: { missing: { gets: [] } } } })
    expect((await read(kiwi, id)).body.trade!.missing).toEqual({ gives: [], gets: [] })
    expect((await read(lin, id)).body.trade!.missing).toEqual({ gives: [105], gets: [] })
    expect((await act(lin, id, 'accept', 2)).body.error).toBe('souls_unavailable')
  })

  it('una contraoferta que llega cuando la oferta caduca no la revive', async () => {
    const { lin, kiwi, id } = await open()
    const order = { gives: { 104: 1 }, gets: { 101: 1 } }
    let time = NOW.getTime() + TURN_TTL_MS - 1
    // Salió a tiempo, pero esperó a un cerrojo hasta que caducó.
    const [late] = await together(
      lin.profile,
      [() => counter(kiwi, id, 1, order, { now: () => time })],
      () => {
        time += 1
      },
    )
    expect(late).toMatchObject({
      status: 409,
      body: { error: 'closed', trade: { state: 'expired' } },
    })
    expect(await row(id)).toMatchObject({ round: 1 })
    expect(await kinds(id)).toEqual(['offer'])
  })

  it.each([
    ['sin ronda', { round: undefined }],
    ['una ronda que no es un número', { round: '1' }],
    ['una ronda cero', { round: 0 }],
    ['sin nada que dar', { gives: [] }],
  ])('no vale %s', async (_, change) => {
    const { kiwi, id } = await open()
    const body = { round: 1, ...sides({ gives: { 104: 1 }, gets: { 101: 1 } }), ...change }
    const asked = await request(kiwi, `/${id}/oferta`, body)
    expect((await handleCounterOffer(asked, id, deps())).status).toBe(400)
  })
})

describe('POST /api/intercambios/[id]/estado', () => {
  it('aceptar reserva las almas de los dos y da 7 días, sin cambiar la lista de nadie', async () => {
    const { lin, kiwi, id } = await open()
    const before = await progressOf(lin, kiwi)
    const taken = await act(kiwi, id, 'accept', 1, LATER(5000))
    expect(taken).toMatchObject({
      status: 200,
      body: {
        id,
        trade: {
          state: 'accepted',
          turn: null,
          expiresAt: new Date(NOW.getTime() + 5000 + CONFIRM_TTL_MS).toISOString(),
        },
      },
    })
    expect(await mine(lin, LATER(5000))).toMatchObject([{ state: 'accepted', unread: true }])
    expect(await kinds(id)).toEqual(['offer', 'accept'])
    expect(await progressOf(lin, kiwi)).toEqual(before)
    // Lo reservado deja de salir en las listas.
    const nox = await fixtures.person('Nox')
    const seen = async (who: Trader) => {
      const path = `/gente/${who.profile}?profile=${nox.profile}`
      const shown = await handleTradePerson(await request(nox, path), who.profile, deps())
      return ((await shown.json()) as { offers: unknown }).offers
    }
    expect(await seen(lin)).toEqual(side({ 103: 2 }))
    expect(await seen(kiwi)).toEqual(side({ 104: 2 }))
  })

  it('dos ofertas por la misma última repetida, aceptadas a la vez: solo sale una', async () => {
    const [lin, kiwi] = await pair()
    const nox = await fixtures.person('Nox', { souls: { 102: 2 } })
    // Lin tiene una sola 101 de más y se la ofrece a los dos.
    const one = (await offer(lin, kiwi)).body.id!
    const two = (await offer(lin, nox)).body.id!
    const answers = await together(lin.profile, [
      () => act(kiwi, one, 'accept'),
      () => act(nox, two, 'accept'),
    ])
    expect(answers.map((each) => each.status).sort()).toEqual([200, 409])
    const lost = answers.find((each) => each.status === 409)!
    expect(lost.body).toMatchObject({
      error: 'souls_unavailable',
      missing: { gives: [], gets: [101] },
      trade: { state: 'open', turn: 'me' },
    })
    const rows = await Promise.all([row(one), row(two)])
    expect(rows.map((each) => each!.status).sort()).toEqual(['accepted', 'open'])
    // La que no salió se puede contestar con otra cosa.
    const [who, id] = answers[0]!.status === 409 ? ([kiwi, one] as const) : ([nox, two] as const)
    expect((await counter(who, id, 1, { gives: { 102: 1 }, gets: { 103: 1 } })).status).toBe(200)
  })

  it('cuatro cambios que quieren la misma, ofrecida o pedida, aceptados a la vez: sale uno', async () => {
    for (let i = 0; i < 5; i += 1) {
      const lin = await fixtures.person('Lin', { souls: { 101: 2 } })
      const people = await Promise.all(
        ['A', 'B', 'C', 'D'].map((name) => fixtures.person(name, { souls: { 102: 2 } })),
      )
      const trades = await Promise.all(
        people.map((who, k) =>
          k % 2
            ? fixtures.trade(who, lin, { from: side({ 102: 1 }), to: side({ 101: 1 }) })
            : fixtures.trade(lin, who, { from: side({ 101: 1 }), to: side({ 102: 1 }) }),
        ),
      )
      const answers = await Promise.all(
        trades.map((trade, k) => act(k % 2 ? lin : people[k]!, trade.id, 'accept')),
      )
      expect(answers.map((one) => one.status).sort()).toEqual([200, 409, 409, 409])
    }
  })

  it.each([
    ['primero acepta', 200],
    ['primero baja', 409],
  ] as const)('el contador baja mientras aceptan: %s', async (_, status) => {
    const { lin, kiwi, id } = await open()
    const lower = async () => {
      const entry = { kind: 'soul', key: '101', value: true, removed: false } as const
      await writeEntries(db(), lin.profile, [{ ...entry, at: NOW.getTime() + 1000 }])
    }
    let taken: ReturnType<typeof act> | undefined
    let lowered: Promise<void> | undefined
    const steps = [() => (taken = act(kiwi, id, 'accept')), () => (lowered = lower())]
    await db().transaction(async (tx) => {
      const own = eq(memberProfile.id, lin.profile)
      await tx.select({ id: memberProfile.id }).from(memberProfile).where(own).for('update')
      // El cerrojo se da por orden de llegada.
      for (const [i, step] of (status === 200 ? steps : steps.reverse()).entries()) {
        void step()
        await untilWaiting(i + 1)
      }
    })
    await lowered
    expect((await taken)!.status).toBe(status)
  })

  it('las dos personas aceptan rondas distintas a la vez: vale una', async () => {
    const { lin, kiwi, id } = await open()
    const order = { gives: { 102: 1 }, gets: { 103: 1 } }
    expect((await counter(kiwi, id, 1, order)).status).toBe(200)
    const [late, good] = await together(lin.profile, [
      () => act(kiwi, id, 'accept', 1, LATER(1000)),
      () => act(lin, id, 'accept', 2, LATER(1000)),
    ])
    expect(good).toMatchObject({ status: 200, body: { trade: { state: 'accepted', round: 2 } } })
    expect(late).toMatchObject({ status: 409, body: { error: 'stale_round', trade: { round: 2 } } })
    expect(await kinds(id)).toEqual(['offer', 'counter', 'accept'])
  })

  it('aceptar y contraofertar a la vez, desde dos pestañas: gana uno', async () => {
    const { lin, kiwi, id } = await open()
    const [took, changed] = await together(lin.profile, [
      () => act(kiwi, id, 'accept'),
      () => counter(kiwi, id, 1, { gives: { 104: 1 }, gets: { 101: 1 } }),
    ])
    expect([took!.status, changed!.status].sort()).toEqual([200, 409])
    const items = await db().select().from(memberTradeItem).where(eq(memberTradeItem.tradeId, id))
    const { status, round } = (await row(id))!
    expect({ status, round, items: items.length }).toEqual(
      took!.status === 200
        ? { status: 'accepted', round: 1, items: 2 }
        : { status: 'open', round: 2, items: 4 },
    )
  })

  it('retirar y aceptar a la vez: gana uno, y el otro ve lo que hay', async () => {
    const { lin, kiwi, id } = await open()
    const answers = await together(lin.profile, [
      () => act(lin, id, 'withdraw'),
      () => act(kiwi, id, 'accept'),
    ])
    expect(answers.map((one) => one.status).sort()).toEqual([200, 409])
    const { status } = (await row(id))!
    expect(['withdrawn', 'accepted']).toContain(status)
    for (const one of answers) expect(one.body.trade!.state).toBe(status)
  })

  it('no se acepta lo que alguno ya no tiene, sea quien sea', async () => {
    const { lin, kiwi, id } = await open()
    await setCount(lin, 101, 1)
    await setCount(kiwi, 102, 1)
    expect(await act(kiwi, id, 'accept')).toMatchObject({
      status: 409,
      body: { error: 'souls_unavailable', missing: { gives: [102], gets: [101] } },
    })
    expect(await row(id)).toMatchObject({ status: 'open' })
  })

  it('sin Premium no hay contador que mirar: se acepta, y lo abierto sigue si se le acaba', async () => {
    const kiwi = await fixtures.person('Kiwi', { souls: { 102: 2 } })
    const lin = await fixtures.person('Lin', { premium: false, listed: false, souls: { 101: 1 } })
    const id = (await offer(lin, kiwi)).body.id!
    await endPremium(kiwi)
    await setCount(kiwi, 102, 1)
    expect((await act(kiwi, id, 'accept')).status).toBe(200)
  })

  it('no se acepta si uno cambió de servidor; rechazar o retirar, sí', async () => {
    const { lin, kiwi, id } = await open()
    await db()
      .update(memberProfile)
      .set({ server: 'Draconiros' })
      .where(eq(memberProfile.id, lin.profile))
    expect((await act(kiwi, id, 'accept')).body.error).toBe('server_changed')
    const order = { gives: { 104: 1 }, gets: { 101: 1 } }
    expect((await counter(kiwi, id, 1, order)).body.error).toBe('server_changed')
    expect((await act(kiwi, id, 'reject')).status).toBe(200)
  })

  it('una oferta caducada no se acepta, ni un instante después', async () => {
    const { kiwi, id } = await open()
    expect((await act(kiwi, id, 'accept', 1, LATER(TURN_TTL_MS))).body.error).toBe('closed')
    expect((await act(kiwi, id, 'accept', 1, LATER(TURN_TTL_MS - 1))).status).toBe(200)
  })

  it.each([
    ['reject', 'kiwi', 'rejected'],
    ['withdraw', 'lin', 'withdrawn'],
  ] as const)('%s cierra la oferta y deja hacer otra', async (action, who, state) => {
    const trade = await open()
    const { lin, kiwi, id } = trade
    const wrong = who === 'lin' ? kiwi : lin
    expect((await act(wrong, id, action)).body.error).toBe('not_now')
    const closed = await act(trade[who], id, action, 1, LATER(1000))
    expect(closed.body.trade).toMatchObject({ state, turn: null })
    expect(await row(id)).toMatchObject({ status: state, closedAt: new Date(NOW.getTime() + 1000) })
    expect(await kinds(id)).toEqual(['offer', action])
    // Cerrada no se toca más.
    for (const again of ['accept', 'reject', 'withdraw', 'cancel']) {
      expect((await act(kiwi, id, again)).body.error).toBe('closed')
    }
    expect((await offer(lin, kiwi)).status).toBe(201)
  })

  it.each(['lin', 'kiwi'] as const)('%s cancela uno aceptado y las almas vuelven', async (who) => {
    const trade = await accepted()
    const { lin, kiwi, id } = trade
    const nox = await fixtures.person('Nox', { souls: { 102: 2 } })
    expect((await offer(lin, nox)).body.error).toBe('souls_unavailable')
    expect((await act(trade[who], id, 'cancel')).body.trade).toMatchObject({ state: 'cancelled' })
    expect((await offer(lin, nox)).status).toBe(201)
    expect((await act(kiwi, id, 'cancel')).body.error).toBe('closed')
  })

  it('una oferta sin aceptar no se cancela, ni un cambio que alguien ya confirmó', async () => {
    const waiting = await open()
    expect((await act(waiting.lin, waiting.id, 'cancel')).body.error).toBe('not_now')
    const { lin, kiwi, id } = await accepted()
    await db().update(memberTrade).set({ fromConfirmedAt: NOW }).where(eq(memberTrade.id, id))
    for (const who of [lin, kiwi]) {
      expect((await act(who, id, 'cancel')).body.error).toBe('not_now')
    }
  })

  it('quien está bloqueado por el panel no acepta, pero puede rechazar', async () => {
    const { kiwi, id } = await open()
    await db().insert(memberCommentBlock).values({ memberId: kiwi.id })
    expect((await act(kiwi, id, 'accept')).body.error).toBe('blocked')
    expect((await act(kiwi, id, 'reject')).status).toBe(200)
  })

  it.each([
    ['otra acción', { action: 'finish', round: 1 }],
    ['sin acción', { round: 1 }],
    ['sin ronda', { action: 'accept' }],
  ])('no vale %s', async (_, body) => {
    const { kiwi, id } = await open()
    const asked = await request(kiwi, `/${id}/estado`, body)
    expect((await handleTradeState(asked, id, deps())).status).toBe(400)
  })

  it('no más cambios por minuto de los que tocan', async () => {
    const lin = await fixtures.person('Lin')
    const tries = await Promise.all(
      Array.from({ length: TRADE_LIMITS.edit.max + 1 }, () => act(lin, randomUUID(), 'accept')),
    )
    expect(tries.filter((one) => one.status === 429)).toEqual([
      { status: 429, body: { error: 'rate_limited' } },
    ])
  })
})

describe('borrar la cuenta', () => {
  const remove = (who: Trader) =>
    deleteAccountData(db(), { memberId: who.id, email: who.email, rateKeys: [] })

  it('con un cambio aceptado se lo lleva entero, y la otra persona recupera sus almas', async () => {
    const { lin, kiwi, id } = await accepted()
    const before = await progressOf(kiwi)
    await remove(lin)
    expect(await row(id)).toBeUndefined()
    expect(await mine(kiwi)).toEqual([])
    expect(await progressOf(kiwi)).toEqual(before)
    const nox = await fixtures.person('Nox', { souls: { 101: 2 } })
    expect((await offer(nox, kiwi)).status).toBe(201)
  })

  it('mientras le llega una oferta espera su turno: ninguna de las dos se cancela', async () => {
    const [lin, kiwi] = await pair()
    const key = tradeOffersKey(lin.id)
    const now = NOW.getTime()
    await takeLimit(db(), key, TRADE_LIMITS.offer, now)
    let made: ReturnType<typeof offer> | undefined
    let removed: Promise<boolean> | undefined
    await db().transaction(async (tx) => {
      // La oferta se para justo antes de guardarse, con sus cerrojos puestos.
      await takeLimit(tx, key, TRADE_LIMITS.offer, now)
      made = offer(lin, kiwi)
      await untilWaiting(1)
      removed = remove(kiwi)
      await untilWaiting(2)
      // Postgres busca quién se espera con quién un segundo después de empezar a esperar: pasado
      // ese tiempo, si se esperaran la una a la otra, cancelaría la oferta.
      await new Promise((resolve) => setTimeout(resolve, 1200))
    })
    expect((await made)!.status).toBe(201)
    expect(await removed).toBe(true)
    expect(await tradesOf(lin)).toEqual([])
  })

  it('a la vez que la otra acepta u ofrece no se queda nadie esperando', async () => {
    for (let i = 0; i < 6; i += 1) {
      const { lin, kiwi, id } = await open()
      const nox = await fixtures.person('Nox', { souls: { 101: 2, 102: 2 } })
      const answers = await together(lin.profile, [
        () => act(kiwi, id, 'accept'),
        () => offer(nox, lin, { gives: { 102: 1 }, gets: { 103: 1 } }),
        async () => ({ status: 200, body: { id: String(await remove(lin)) } as Body }),
      ])
      for (const one of answers) expect([200, 201, 404]).toContain(one.status)
      expect(await row(id)).toBeUndefined()
      expect(await mine(nox)).toEqual([])
    }
  })
})

describe('sweep', () => {
  it('borra lo que ya no lee nadie, con todo lo suyo, y deja lo demás', async () => {
    const old = await open()
    const closed = await open()
    await act(closed.kiwi, closed.id, 'reject', 1, LATER(TURN_TTL_MS - 1000))
    const running = await accepted()
    await sweep(db(), NOW.getTime() + TURN_TTL_MS + CLOSED_TRADE_MS - 1)
    expect(await row(old.id)).toBeDefined()
    await sweep(db(), NOW.getTime() + TURN_TTL_MS + CLOSED_TRADE_MS)
    expect(await row(old.id)).toBeUndefined()
    expect(await kinds(old.id)).toEqual([])
    expect(await row(closed.id)).toBeUndefined()
    expect(await row(running.id)).toBeDefined()
  })
})

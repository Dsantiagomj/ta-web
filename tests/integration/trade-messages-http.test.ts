import { randomUUID } from 'node:crypto'

import { and, asc, eq } from '@payloadcms/db-postgres/drizzle'
import { testUtils } from 'better-auth/plugins'
import type { Payload } from 'payload'
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest'

import { blockMember } from '@/lib/comments/store'
import { openStream } from '@/lib/live/hub'
import { createMemberAuth } from '@/lib/members/auth'
import { memberCommentBlock, memberMute, memberTrade, memberTradeEvent } from '@/lib/members/schema'
import {
  handleCounterOffer,
  handleMyTrades,
  handleOffer,
  handleTrade,
  handleTradeMessage,
  handleTradeSeen,
  handleTradeState,
  type TradeDeps,
} from '@/lib/trades/http'
import { EVENTS_PAGE_SIZE, type TradeCard, type TradeDetail } from '@/lib/trades/mine'
import { CLOSED_TRADE_MS, TRADE_LIMITS, TURN_TTL_MS } from '@/lib/trades/rules'

import { untilSomeoneWaits, type Tx } from './fixtures/locks'
import { tradeFixtures, type Trader } from './fixtures/trades'
import { startPayload } from './payload'

// La conversación de un intercambio (C2) por HTTP, con sesiones reales: quién escribe, hasta cuándo,
// qué queda sin leer y a quién se le avisa en vivo.
const ORIGIN = 'http://localhost:3000'
const ENV = {
  BETTER_AUTH_SECRET: 'secreto-de-pruebas-de-integracion-de-miembros-0123456789',
  BETTER_AUTH_URL: ORIGIN,
  MEMBERS_ENABLED: '1',
  TRADES_ENABLED: '1',
}
const NOW = new Date()
const at = (ms: number) => ({ now: () => NOW.getTime() + ms })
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
afterAll(async () => {
  await fixtures.cleanup()
  await payload.destroy()
})

type Extra = Partial<TradeDeps>
type Body = { id?: string; error?: string; trade?: TradeDetail; trades?: TradeCard[] }
type Handler = (request: Request, id: string, deps: TradeDeps) => Promise<Response>

async function call(
  who: Trader | null,
  handler: Handler,
  id: string,
  body?: unknown,
  { origin = ORIGIN, query = '', ...extra }: Extra & { origin?: string; query?: string } = {},
) {
  const { test } = await auth.$context
  const headers = new Headers(who ? await test.getAuthHeaders({ userId: who.id }) : undefined)
  if (body !== undefined) {
    headers.set('content-type', 'application/json')
    headers.set('origin', origin)
  }
  const init = body === undefined ? {} : { method: 'POST', body: JSON.stringify(body) }
  const response = await handler(
    new Request(`${ORIGIN}/api/intercambios/${id}${query}`, { ...init, headers }),
    id,
    { auth, db: db(), env: ENV, now: at(0).now, souls: async () => [101, 102, 103], ...extra },
  )
  const text = await response.text()
  return { status: response.status, body: (text ? JSON.parse(text) : null) as Body, response }
}
const say = (who: Trader | null, id: string, body: unknown = 'Hola', extra: Extra = {}) =>
  call(who, handleTradeMessage, id, { body }, extra)
const see = (who: Trader, id: string, until: unknown, extra: Extra = {}) =>
  call(who, handleTradeSeen, id, { until }, extra)
const read = async (who: Trader, id: string, extra: Extra & { query?: string } = {}) => {
  const { status, body } = await call(who, handleTrade, id, undefined, extra)
  return { status, trade: body.trade, error: body.error }
}
const card = async (who: Trader, extra: Extra = {}) =>
  (await call(who, (request, _, deps) => handleMyTrades(request, deps), '', undefined, extra)).body
    .trades![0]
const bodies = (trade?: TradeDetail) => trade?.events.map((event) => event.body)

const soul = (monsterId: number) => [{ monsterId, quantity: 1 }]
async function open(values: Partial<typeof memberTrade.$inferInsert> = {}) {
  const [lin, kiwi] = await Promise.all([
    fixtures.person('Lin', { souls: { 101: 2, 103: 2 } }),
    fixtures.person('Kiwi', { souls: { 102: 2 } }),
  ])
  const { id } = await fixtures.trade(lin, kiwi, { from: soul(101), to: soul(102) }, values)
  return { lin, kiwi, id }
}

const tabs: { close: () => void }[] = []
afterEach(() => {
  for (const tab of tabs.splice(0)) tab.close()
})
/** Una pestaña conectada al canal en vivo, y los avisos que le llegan. */
function tab(who: Trader) {
  const opened = openStream({ memberId: who.id, sessionId: randomUUID() })!
  opened.admit()
  tabs.push(opened)
  const seen = { text: '' }
  const reader = opened.stream.getReader()
  const decoder = new TextDecoder()
  void (async () => {
    for (;;) {
      const { done, value } = await reader.read()
      if (done) return
      seen.text += decoder.decode(value)
    }
  })()
  return () => [...seen.text.matchAll(/event: cambio\ndata: (.+)\n/g)].map(([, one]) => one)
}
const settled = () => new Promise((done) => setTimeout(done, 20))
const about = (id: string) => JSON.stringify({ topic: 'intercambios', id })

describe('POST /api/intercambios/[id]/mensajes', () => {
  it('escribe cualquiera de las dos personas, y las dos lo leen en orden', async () => {
    const { lin, kiwi, id } = await open()
    const first = await say(lin, id, '  ¿Hoy a las 9?  ', at(1000))
    expect(first).toMatchObject({ status: 201, body: { id, trade: { id, state: 'open' } } })
    await say(kiwi, id, 'Vale', at(2000))
    expect((await read(kiwi, id, at(3000))).trade!.events).toMatchObject([
      { kind: 'message', round: 1, by: 'them', body: '¿Hoy a las 9?' },
      { kind: 'message', round: 1, by: 'me', body: 'Vale' },
    ])
    // Hablar no cambia la oferta ni a quién le toca, ni da más tiempo para contestar.
    const [row] = await db().select().from(memberTrade).where(eq(memberTrade.id, id))
    expect(row).toMatchObject({ status: 'open', turn: 'to', round: 1 })
    expect(row!.expiresAt.getTime()).toBe(NOW.getTime() + TURN_TTL_MS)
  })

  it('sin sesión, con otro origen, sin texto o con algo de más, no', async () => {
    const { lin, id } = await open()
    expect((await say(null, id)).status).toBe(401)
    const other = { origin: 'https://otro.test' }
    expect((await call(lin, handleTradeMessage, id, { body: 'Hola' }, other)).status).toBe(403)
    for (const body of ['', '  \u200b ', 'a'.repeat(501), 7, null]) {
      expect((await say(lin, id, body)).status).toBe(400)
    }
    expect((await call(lin, handleTradeMessage, id, { body: 'Hola', id })).status).toBe(400)
    expect((await call(lin, handleTradeMessage, id, { body: 'a'.repeat(500) })).status).toBe(201)
    const off = { env: { ...ENV, TRADES_ENABLED: '0' } }
    expect((await say(lin, id, 'Hola', off)).status).toBe(404)
  })

  it('otra persona no puede, y le responde como uno inventado', async () => {
    const { id } = await open()
    const nox = await fixtures.person('Nox')
    for (const which of [id, randomUUID(), 'nada']) {
      expect(await say(nox, which)).toMatchObject(MISSING)
    }
  })

  it.each<[string, Partial<typeof memberTrade.$inferInsert>, number]>([
    ['aceptado', { status: 'accepted' }, 201],
    ['que uno dice que no se hizo', { status: 'disputed', closedAt: NOW }, 201],
    ['rechazado', { status: 'rejected', closedAt: NOW }, 409],
    ['hecho', { status: 'done', closedAt: NOW }, 409],
    ['caducado', { expiresAt: new Date(NOW.getTime() - 1) }, 409],
    ['sin confirmar a tiempo', { status: 'accepted', expiresAt: NOW }, 409],
  ])('en uno %s', async (_, values, status) => {
    const { kiwi, id } = await open(values)
    const said = await say(kiwi, id)
    expect(said.status).toBe(status)
    if (status === 409) expect(said.body).toMatchObject({ error: 'closed', trade: { id } })
  })

  it('siete días después de cerrarse ya no existe', async () => {
    const { lin, id } = await open({ status: 'disputed', closedAt: NOW })
    expect((await say(lin, id, 'Hola', at(CLOSED_TRADE_MS - 1))).status).toBe(201)
    expect(await say(lin, id, 'Hola', at(CLOSED_TRADE_MS))).toMatchObject(MISSING)
  })

  it('con un bloqueo entre los dos deja de existir, y a quien bloqueó el panel no se le deja', async () => {
    const { lin, kiwi, id } = await open()
    await blockMember(db(), kiwi.id, 'panel')
    expect(await say(kiwi, id)).toMatchObject({ status: 403, body: { error: 'blocked' } })
    expect(await say(lin, id)).toMatchObject(MISSING)

    const muted = await open()
    await db()
      .insert(memberMute)
      .values({ memberId: muted.kiwi.id, mutedId: muted.lin.id, profileId: muted.lin.profile })
    expect(await say(muted.lin, muted.id)).toMatchObject(MISSING)
    expect(await say(muted.kiwi, muted.id)).toMatchObject(MISSING)
  })

  it.each<[string, number, (tx: Tx, trade: Awaited<ReturnType<typeof open>>) => Promise<unknown>]>([
    [
      'rechazan el cambio',
      409,
      (tx, { id }) =>
        tx
          .update(memberTrade)
          .set({ status: 'rejected', closedAt: NOW })
          .where(eq(memberTrade.id, id)),
    ],
    [
      'llega un bloqueo',
      404,
      (tx, { lin, kiwi }) => tx.insert(memberMute).values({ memberId: lin.id, mutedId: kiwi.id }),
    ],
  ])('si %s mientras se manda, no sale', async (_, status, change) => {
    const trade = await open()
    let late: ReturnType<typeof say> | undefined
    await db().transaction(async (tx) => {
      await tx.select().from(memberTrade).where(eq(memberTrade.id, trade.id)).for('update')
      late = say(trade.kiwi, trade.id)
      await untilSomeoneWaits(tx)
      await change(tx, trade)
    })
    expect((await late)!.status).toBe(status)
    const kept = db().select().from(memberTradeEvent).where(eq(memberTradeEvent.tradeId, trade.id))
    expect(await kept).toEqual([])
  })

  it('no más mensajes por hora de los que tocan', async () => {
    const { lin, id } = await open()
    const { max, windowMs } = TRADE_LIMITS.message
    for (let n = 0; n < max; n += 1) expect((await say(lin, id)).status).toBe(201)
    const over = await say(lin, id)
    expect(over).toMatchObject({ status: 429, body: { error: 'message_limit' } })
    expect(over.response.headers.get('retry-after')).toBe(String(windowMs / 1000))
    expect((await say(lin, id, 'Hola', at(windowMs))).status).toBe(201)
  })

  it('una conversación larga va por páginas, con las rondas de lo que enseña', async () => {
    const { lin, kiwi, id } = await open({ round: 2 })
    const said = (n: number) => ({ body: `m${n}`, createdAt: new Date(NOW.getTime() + n) })
    await db()
      .insert(memberTradeEvent)
      .values(
        Array.from({ length: EVENTS_PAGE_SIZE + 2 }, (_, n) => ({
          tradeId: id,
          memberId: n % 2 ? lin.id : kiwi.id,
          kind: 'message',
          round: 2,
          ...said(n),
        })),
      )
    const last = (await read(lin, id)).trade!
    expect(bodies(last)).toHaveLength(EVENTS_PAGE_SIZE)
    expect(bodies(last)!.at(0)).toBe('m2')
    expect(bodies(last)!.at(-1)).toBe(`m${EVENTS_PAGE_SIZE + 1}`)
    const older = (await read(lin, id, { query: `?before=${last.before}` })).trade!
    expect(bodies(older)).toEqual(['m0', 'm1'])
    expect(older.before).toBeNull()
    expect((await read(lin, id, { query: '?before=x' })).status).toBe(400)
  })

  it('un mensaje oculto no está; el de una oferta deja la oferta sin su texto', async () => {
    const { lin, kiwi, id } = await open()
    await say(lin, id, 'Feo', at(1000))
    const by = { tradeId: id, memberId: lin.id, round: 1, hiddenBy: 'reports' }
    await db()
      .insert(memberTradeEvent)
      .values({ ...by, kind: 'offer', body: 'Feo también', createdAt: NOW })
    await db()
      .update(memberTradeEvent)
      .set({ hiddenBy: 'reports' })
      .where(and(eq(memberTradeEvent.tradeId, id), eq(memberTradeEvent.kind, 'message')))
    for (const who of [lin, kiwi]) {
      expect((await read(who, id, at(2000))).trade!.events).toMatchObject([
        { kind: 'offer', body: null },
      ])
    }
    expect(await card(kiwi, at(2000))).toMatchObject({ changedAt: NOW.toISOString() })
  })
})

describe('POST /api/intercambios/[id]/visto', () => {
  const until = (ms: number) => new Date(NOW.getTime() + ms).toISOString()

  it('deja sin leer lo que llegó después, y no vuelve atrás ni pasa de ahora', async () => {
    const { lin, kiwi, id } = await open()
    await say(lin, id, 'Uno', at(1000))
    await say(lin, id, 'Dos', at(2000))
    expect((await card(kiwi, at(3000)))!.unread).toBe(true)
    expect((await card(lin, at(3000)))!.unread).toBe(false)
    expect((await see(kiwi, id, until(1000), at(3000))).status).toBe(204)
    expect((await card(kiwi, at(3000)))!.unread).toBe(true)
    await see(kiwi, id, until(2000), at(3000))
    expect((await card(kiwi, at(3000)))!.unread).toBe(false)
    await see(kiwi, id, until(1000), at(3000))
    expect((await card(kiwi, at(3000)))!.unread).toBe(false)
    // Al abrirla se sabe hasta dónde había leído, para marcar lo nuevo.
    expect((await read(kiwi, id, at(3000))).trade!.seenAt).toBe(until(2000))
    // Hasta dentro de un año: cuenta como ahora, y lo que llegue después sigue sin leer.
    await see(kiwi, id, until(365 * 86_400_000), at(3000))
    await say(lin, id, 'Tres', at(4000))
    expect((await card(kiwi, at(5000)))!.unread).toBe(true)
  })

  it('cada persona marca lo suyo, y nadie más', async () => {
    const { lin, kiwi, id } = await open()
    await say(lin, id, 'Uno', at(1000))
    await say(kiwi, id, 'Dos', at(2000))
    await see(lin, id, until(2000), at(3000))
    expect((await card(lin, at(3000)))!.unread).toBe(false)
    expect((await card(kiwi, at(3000)))!.unread).toBe(true)
    const nox = await fixtures.person('Nox')
    expect(await see(nox, id, until(2000), at(3000))).toMatchObject(MISSING)
    expect(await see(nox, 'nada', until(2000))).toMatchObject(MISSING)
    for (const wrong of ['ayer', 5, null]) expect((await see(kiwi, id, wrong)).status).toBe(400)
  })
})

describe('los avisos en vivo', () => {
  it('cada cambio se le dice a la otra persona, sin contenido, y a nadie más', async () => {
    const [lin, kiwi, nox] = await Promise.all([
      fixtures.person('Lin', { souls: { 101: 2, 103: 2 } }),
      fixtures.person('Kiwi', { souls: { 102: 2 } }),
      fixtures.person('Nox'),
    ])
    const [toLin, toKiwi, toNox] = [tab(lin), tab(kiwi), tab(nox)]
    const order = { gives: soul(101), gets: soul(102) }
    const offered = await call(lin, (request, _, deps) => handleOffer(request, deps), '', {
      profileId: lin.profile,
      to: kiwi.profile,
      ...order,
    })
    const id = offered.body.id!
    expect(offered.status).toBe(201)
    await vi.waitFor(() => expect(toKiwi()).toEqual([about(id)]))

    const other = { round: 1, gives: soul(102), gets: soul(103) }
    expect((await call(kiwi, handleCounterOffer, id, other, at(1000))).status).toBe(200)
    expect((await say(kiwi, id, 'Mejor esta', at(2000))).status).toBe(201)
    await vi.waitFor(() => expect(toLin()).toEqual([about(id), about(id)]))

    const accept = { round: 2, action: 'accept' }
    expect((await call(lin, handleTradeState, id, accept, at(3000))).status).toBe(200)
    await vi.waitFor(() => expect(toKiwi()).toEqual([about(id), about(id)]))
    // Lo que no salió, y leer, no avisan.
    expect((await call(lin, handleTradeState, id, accept, at(4000))).status).toBe(409)
    await see(lin, id, NOW.toISOString(), at(4000))
    await settled()
    expect([toLin().length, toKiwi().length, toNox().length]).toEqual([2, 2, 0])
  })

  it('a quien ya no puede verlo no se le dice nada', async () => {
    const { lin, kiwi, id } = await open()
    const [toLin, toKiwi] = [tab(lin), tab(kiwi)]
    // Solo el bloqueo: `blockMember` cancela además el intercambio, y no quedaría nada que contestar.
    await db().insert(memberCommentBlock).values({ memberId: kiwi.id, blockedBy: 'panel' })
    const reject = { round: 1, action: 'reject' }
    expect((await call(kiwi, handleTradeState, id, reject)).status).toBe(200)
    await settled()
    expect([toLin(), toKiwi()]).toEqual([[], []])
  })

  it('escribir a la vez no pierde ni desordena nada', async () => {
    const { lin, kiwi, id } = await open()
    const all = await Promise.all(
      [lin, kiwi, lin, kiwi].map((who, n) => say(who, id, `m${n}`, at(1000 + n))),
    )
    expect(all.map(({ status }) => status)).toEqual([201, 201, 201, 201])
    const kept = await db()
      .select({ body: memberTradeEvent.body })
      .from(memberTradeEvent)
      .where(eq(memberTradeEvent.tradeId, id))
      .orderBy(asc(memberTradeEvent.createdAt))
    expect(kept.map(({ body }) => body)).toEqual(['m0', 'm1', 'm2', 'm3'])
  })
})

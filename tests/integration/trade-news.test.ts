import { eq } from '@payloadcms/db-postgres/drizzle'
import { testUtils } from 'better-auth/plugins'
import type { Payload } from 'payload'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import { createMemberAuth } from '@/lib/members/auth'
import { memberCommentBlock, memberTrade, memberTradeEvent } from '@/lib/members/schema'
import { handleTradeNews } from '@/lib/trades/http'
import { tradeNews } from '@/lib/trades/news'
import { CLOSED_TRADE_MS, TURN_TTL_MS } from '@/lib/trades/rules'

import { tradeFixtures, type Trader } from './fixtures/trades'
import { startPayload } from './payload'

// Lo que falta por ver en los intercambios de almas (C2), que viaja en /api/me.
const ENV = {
  BETTER_AUTH_SECRET: 'secreto-de-pruebas-de-integracion-de-miembros-0123456789',
  BETTER_AUTH_URL: 'http://localhost:3000',
  MEMBERS_ENABLED: '1',
  TRADES_ENABLED: '1',
}
const NOW = new Date()
const at = (ms: number) => new Date(NOW.getTime() + ms)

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

const NOTHING = { unread: 0, turns: 0 }
const news = (who: Trader, now = at(1000)) => tradeNews(db(), who.id, now)
const step = async (
  tradeId: string,
  who: Trader,
  kind: string,
  values: Partial<typeof memberTradeEvent.$inferInsert> = {},
) => {
  const [event] = await db()
    .insert(memberTradeEvent)
    .values({ tradeId, memberId: who.id, kind, round: 1, createdAt: NOW, ...values })
    .returning()
  return event!.id
}
const offered = async (values: Partial<typeof memberTrade.$inferInsert> = {}) => {
  const [lin, kiwi] = await Promise.all([fixtures.person('Lin'), fixtures.person('Kiwi')])
  const trade = await fixtures.trade(kiwi, lin, {}, { turn: 'to', ...values })
  const event = await step(trade.id, kiwi, 'offer', { body: 'Hola' })
  return { lin, kiwi, event, id: trade.id }
}

describe('GET /api/intercambios/novedades', () => {
  it('lo mismo que lleva /api/me; apagado o sin sesión, no', async () => {
    const auth = createMemberAuth(db(), { env: ENV, plugins: [testUtils()] })
    const { lin } = await offered()
    const ask = async (headers: Headers, env = ENV) => {
      const request = new Request('http://localhost:3000/api/intercambios/novedades', { headers })
      return handleTradeNews(request, {
        auth,
        db: db(),
        env,
        now: () => at(1000).getTime(),
        souls: async () => [101],
      })
    }
    const { test } = await auth.$context
    const headers = await test.getAuthHeaders({ userId: lin.id })
    expect(await (await ask(headers)).json()).toEqual(await news(lin))
    expect((await ask(headers, { ...ENV, TRADES_ENABLED: '' })).status).toBe(404)
    expect((await ask(new Headers())).status).toBe(401)
  })
})

describe('tradeNews', () => {
  it('una oferta: a quien la recibe le toca contestar y tiene algo nuevo; a quien la hace, nada', async () => {
    const { lin, kiwi, id, event } = await offered()
    expect(await news(lin)).toEqual({
      unread: 1,
      turns: 1,
      latest: {
        id: event,
        trade: id,
        kind: 'offer',
        name: 'Kiwi',
        head: expect.any(String),
        body: 'Hola',
      },
    })
    expect(await news(kiwi)).toEqual(NOTHING)
  })

  it('leída sigue esperando respuesta; caducada, ya no', async () => {
    const { lin, id } = await offered()
    await db().update(memberTrade).set({ toReadAt: NOW }).where(eq(memberTrade.id, id))
    expect(await news(lin)).toEqual({ unread: 0, turns: 1 })
    expect(await news(lin, at(TURN_TTL_MS + 1000))).toEqual(NOTHING)
  })

  it('lo último es lo último que hizo la otra persona, en cualquier intercambio', async () => {
    const { lin, id } = await offered()
    const bruma = await fixtures.person('Bruma')
    const accepted = await fixtures.trade(lin, bruma, {}, { status: 'accepted' })
    await step(accepted.id, bruma, 'accept', { createdAt: at(100) })
    await step(id, lin, 'message', { body: 'Lo pienso', createdAt: at(200) })
    expect(await news(lin)).toMatchObject({
      unread: 2,
      turns: 1,
      latest: { trade: accepted.id, kind: 'accept', name: 'Bruma', body: null },
    })
  })

  it('un mensaje oculto no cuenta, y de una oferta oculta no se dice el texto', async () => {
    const { lin, kiwi, id, event } = await offered()
    await step(id, kiwi, 'message', { body: 'Feo', hiddenBy: 'moderator', createdAt: at(100) })
    await db()
      .update(memberTradeEvent)
      .set({ hiddenBy: 'moderator' })
      .where(eq(memberTradeEvent.id, event))
    expect(await news(lin)).toMatchObject({ unread: 1, latest: { id: event, body: null } })
  })

  it('lo que ya no puede leer no cuenta: cerrado hace una semana, o con quien bloqueó el panel', async () => {
    const closed = { status: 'withdrawn' as const, closedAt: NOW }
    const old = await offered(closed)
    expect(await news(old.lin)).toMatchObject({ unread: 1, turns: 0 })
    expect(await news(old.lin, at(CLOSED_TRADE_MS + 1000))).toEqual(NOTHING)
    const { lin, kiwi } = await offered()
    await db().insert(memberCommentBlock).values({ memberId: kiwi.id, blockedBy: '1' })
    expect(await news(lin)).toEqual(NOTHING)
  })
})

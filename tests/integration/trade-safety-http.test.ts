import { randomUUID } from 'node:crypto'

import { eq, sql } from '@payloadcms/db-postgres/drizzle'
import { testUtils } from 'better-auth/plugins'
import type { Payload } from 'payload'
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'

import {
  handleBoardList,
  handleBoardMute,
  handleBoardMutes,
  handleBoardUnmute,
} from '@/lib/board/http'
import { blockMember, unblockMember } from '@/lib/comments/store'
import { REPORTED_WAIT_MS } from '@/lib/conversations/rules'
import { deleteAccountData } from '@/lib/members/account-data'
import { createMemberAuth } from '@/lib/members/auth'
import { blockMember as blockAccount } from '@/lib/members/device-report'
import { member, memberTrade, memberTradeEvent, memberTradeReport } from '@/lib/members/schema'
import {
  handleMyTrades,
  handleOffer,
  handleTrade,
  handleTradeReport,
  handleTradeState,
  type TradeDeps,
} from '@/lib/trades/http'
import { sendMessage } from '@/lib/trades/messages'
import type { TradeCard, TradeDetail } from '@/lib/trades/mine'
import { makeOffer, sweep } from '@/lib/trades/offers'
import { CLOSED_TRADE_MS, CONFIRM_TTL_MS, TRADE_LIMITS } from '@/lib/trades/rules'
import { soulsOf } from '@/lib/trades/store'
import { changeList } from '@/lib/trades/write'

import { untilSomeoneWaits, type Tx } from './fixtures/locks'
import { tradeFixtures, type Trader } from './fixtures/trades'
import { startPayload } from './payload'

// Reportar en un intercambio de almas y lo que un bloqueo hace con los que hay en marcha (C2), por
// HTTP y con sesiones reales.
const captureException = vi.hoisted(() => vi.fn())
vi.mock('@sentry/nextjs', () => ({ captureException }))

const ORIGIN = 'http://localhost:3000'
const ENV = {
  BETTER_AUTH_SECRET: 'secreto-de-pruebas-de-integracion-de-miembros-0123456789',
  BETTER_AUTH_URL: ORIGIN,
  MEMBERS_ENABLED: '1',
  TRADES_ENABLED: '1',
}
const NOW = new Date()
const at = (ms: number) => ({ now: () => NOW.getTime() + ms })

let payload: Payload
const db = () => payload.db.drizzle
const withSessions = () => createMemberAuth(db(), { env: ENV, plugins: [testUtils()] })
let auth: ReturnType<typeof withSessions>
const fixtures = tradeFixtures(() => payload, NOW)

beforeAll(async () => {
  payload = await startPayload()
  auth = withSessions()
})
beforeEach(() => captureException.mockReset())
afterAll(async () => {
  await fixtures.cleanup()
  await payload.destroy()
})

type Extra = Partial<TradeDeps> & { origin?: string }
type Body = { error?: string; trade?: TradeDetail; trades?: TradeCard[]; people?: unknown[] }
type Handler = (request: Request, id: string, deps: TradeDeps) => Promise<Response>

async function call(
  method: string,
  who: Trader | null,
  handler: Handler,
  id: string,
  body?: unknown,
  { origin = ORIGIN, ...extra }: Extra = {},
) {
  const { test } = await auth.$context
  const headers = new Headers(who ? await test.getAuthHeaders({ userId: who.id }) : undefined)
  if (method !== 'GET') headers.set('origin', origin)
  if (body !== undefined) headers.set('content-type', 'application/json')
  const response = await handler(
    new Request(`${ORIGIN}/api/intercambios/${id}`, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
    }),
    id,
    { auth, db: db(), env: ENV, now: at(0).now, souls: async () => [101, 102], ...extra },
  )
  const text = await response.text()
  return { status: response.status, body: (text ? JSON.parse(text) : {}) as Body, response }
}
const report = (who: Trader | null, id: string, body: object = {}, extra: Extra = {}) =>
  call('POST', who, handleTradeReport, id, { reason: 'offensive', ...body }, extra)
const read = async (who: Trader, id: string, extra: Extra = {}) =>
  call('GET', who, handleTrade, id, undefined, extra)
const mine = async (who: Trader) =>
  (await call('GET', who, (request, _, deps) => handleMyTrades(request, deps), '')).body.trades!
const mute = (who: Trader, other: Trader) => call('PUT', who, handleBoardMute, other.profile)
const unmute = (who: Trader, other: Trader) => call('DELETE', who, handleBoardUnmute, other.profile)
const offer = (from: Trader, to: Trader) =>
  call('POST', from, (request, _, deps) => handleOffer(request, deps), '', {
    profileId: from.profile,
    to: to.profile,
    gives: soul(101),
    gets: soul(102),
  })
const act = (who: Trader, id: string, action: string, extra: Extra = {}) =>
  call('POST', who, handleTradeState, id, { round: 1, action }, extra)

const ADMIN = { id: 1, role: 'admin' } as never
/** Los dos bloqueos del panel: solo los comentarios, o la cuenta entera. */
const PANEL_BLOCKS = [
  ['de los comentarios', (id: string) => blockMember(db(), id, 'panel')],
  ['de la cuenta', (id: string) => blockAccount(db(), ADMIN, { memberId: id })],
] as const

const soul = (monsterId: number) => [{ monsterId, quantity: 1 }]
const people = () =>
  Promise.all([
    fixtures.person('Lin', { souls: { 101: 2 } }),
    fixtures.person('Kiwi', { souls: { 102: 2 } }),
  ])
async function open(values: Partial<typeof memberTrade.$inferInsert> = {}) {
  const [lin, kiwi] = await people()
  const { id } = await fixtures.trade(lin, kiwi, { from: soul(101), to: soul(102) }, values)
  return { lin, kiwi, id }
}
const accepted = {
  status: 'accepted' as const,
  expiresAt: new Date(NOW.getTime() + CONFIRM_TTL_MS),
}
async function wrote(tradeId: string, who: Trader, body: string | null, kind = 'message') {
  const [event] = await db()
    .insert(memberTradeEvent)
    .values({ tradeId, memberId: who.id, kind, round: 1, body, createdAt: NOW })
    .returning()
  return event!.id
}
const reportsOf = (id: string) =>
  db().select().from(memberTradeReport).where(eq(memberTradeReport.tradeId, id))
const rowOf = async (id: string) =>
  (await db().select().from(memberTrade).where(eq(memberTrade.id, id)))[0]
const kinds = async (id: string) =>
  (await db().select().from(memberTradeEvent).where(eq(memberTradeEvent.tradeId, id))).map(
    (event) => event.kind,
  )

describe('reportar', () => {
  it('apagado, 404; desde otro sitio, 403; sin cuenta, 401', async () => {
    const { lin, id } = await open()
    const off = { env: { ...ENV, TRADES_ENABLED: '' } }
    expect((await report(lin, id, {}, off)).status).toBe(404)
    expect((await report(lin, id, {}, { origin: 'https://otro.test' })).status).toBe(403)
    expect((await report(null, id)).status).toBe(401)
    expect(await reportsOf(id)).toEqual([])
  })

  it('a la otra persona, una vez, y solo lo sabe quien reportó', async () => {
    const { lin, kiwi, id } = await open()
    expect((await report(lin, id, { reason: 'cheat' })).status).toBe(204)
    expect((await report(lin, id, { reason: 'spam' })).status).toBe(204)
    expect(await reportsOf(id)).toMatchObject([
      { reporterId: lin.id, eventId: null, reason: 'cheat', reviewedAt: null },
    ])
    expect((await read(lin, id)).body.trade).toMatchObject({ reported: true })
    const theirs = await read(kiwi, id)
    expect(theirs.body.trade).toMatchObject({ reported: false, unread: false })
    expect(JSON.stringify(theirs.body)).not.toContain('cheat')
    // Reportarse el uno al otro son dos cosas.
    expect((await report(kiwi, id)).status).toBe(204)
    expect(await reportsOf(id)).toHaveLength(2)
  })

  it('un mensaje o el texto de una oferta de la otra persona, no lo propio ni un paso', async () => {
    const { lin, kiwi, id } = await open()
    const [bad, note, own, step] = await Promise.all([
      wrote(id, kiwi, 'Feo'),
      wrote(id, kiwi, 'Nota fea', 'offer'),
      wrote(id, lin, 'Lo mío'),
      wrote(id, kiwi, null, 'accept'),
    ])
    for (const eventId of [bad, note]) {
      expect((await report(lin, id, { eventId })).status).toBe(204)
      expect((await report(lin, id, { eventId })).status).toBe(204)
    }
    expect(await reportsOf(id)).toHaveLength(2)
    expect(await report(lin, id, { eventId: own })).toMatchObject({
      status: 403,
      body: { error: 'own' },
    })
    expect((await report(lin, id, { eventId: step })).status).toBe(404)
    const { trade } = (await read(lin, id)).body
    expect(trade!.reported).toBe(false)
    expect(trade!.events.filter((event) => event.reported).map((event) => event.body)).toEqual(
      expect.arrayContaining(['Feo', 'Nota fea']),
    )
    expect(trade!.events.filter((event) => event.reported)).toHaveLength(2)
  })

  it('lo de otro intercambio, lo oculto o lo inventado no existe; un motivo sin sentido no pasa', async () => {
    const [{ lin, id }, other] = await Promise.all([open(), open()])
    const elsewhere = await wrote(other.id, other.kiwi, 'Feo')
    for (const eventId of [elsewhere, randomUUID(), 'x']) {
      expect((await report(lin, id, { eventId })).status).toBe(404)
    }
    expect((await report(lin, other.id)).status).toBe(404)
    expect((await report(lin, randomUUID())).status).toBe(404)
    expect((await report(lin, 'x')).status).toBe(404)
    for (const body of [{ reason: 'feo' }, { reason: null }, { eventId: 7 }, { eventId: null }]) {
      expect((await report(lin, id, body)).status).toBe(400)
    }
    const hidden = await wrote(other.id, other.kiwi, 'Peor')
    await db()
      .update(memberTradeEvent)
      .set({ hiddenBy: 'moderator' })
      .where(eq(memberTradeEvent.id, hidden))
    expect((await report(other.lin, other.id, { eventId: hidden })).status).toBe(404)
    expect([...(await reportsOf(id)), ...(await reportsOf(other.id))]).toEqual([])
  })

  it('vale mientras la conversación se puede leer', async () => {
    const { lin, kiwi, id } = await open({ status: 'rejected', closedAt: NOW })
    expect((await report(lin, id, {}, at(CLOSED_TRADE_MS - 1000))).status).toBe(204)
    expect((await report(kiwi, id, {}, at(CLOSED_TRADE_MS + 1000))).status).toBe(404)
  })

  it('un bloqueo entre las dos no lo impide; quien bloqueó el panel también puede', async () => {
    const { lin, kiwi, id } = await open()
    expect((await mute(kiwi, lin)).status).toBe(204)
    expect((await read(lin, id)).status).toBe(404)
    expect((await report(lin, id)).status).toBe(204)
    await blockMember(db(), lin.id, 'panel')
    expect((await report(lin, id)).status).toBe(204)
  })

  it.each(PANEL_BLOCKS)(
    'con la otra persona bloqueada en el panel (%s), el intercambio no existe',
    async (_, block) => {
      const { lin, kiwi, id } = await open({ status: 'rejected', closedAt: NOW })
      expect((await read(kiwi, id)).status).toBe(200)
      await block(lin.id)
      expect((await read(kiwi, id)).status).toBe(404)
      expect(await mine(kiwi)).toEqual([])
      expect((await report(kiwi, id)).status).toBe(404)
    },
  )

  it('tiene su límite', async () => {
    const { lin, id } = await open()
    for (let i = 0; i < TRADE_LIMITS.report.max; i++) await report(lin, id)
    const { status, response } = await report(lin, id)
    expect(status).toBe(429)
    expect(response.headers.get('retry-after')).toBe(String(TRADE_LIMITS.report.windowMs / 1000))
  })
})

describe('la limpieza', () => {
  it('espera a lo que nadie ha revisado, como mucho 30 días más', async () => {
    const values = { status: 'rejected' as const, closedAt: NOW }
    const [plain, waiting, seen] = await Promise.all([open(values), open(values), open(values)])
    await Promise.all([report(waiting.lin, waiting.id), report(seen.lin, seen.id)])
    await db()
      .update(memberTradeReport)
      .set({ reviewedAt: NOW })
      .where(eq(memberTradeReport.tradeId, seen.id))
    const all = [plain.id, waiting.id, seen.id]
    const left = async () => {
      const rows = await Promise.all(all.map(rowOf))
      return rows.flatMap((row) => row?.id ?? [])
    }
    await sweep(db(), NOW.getTime() + CLOSED_TRADE_MS - 1000)
    expect(await left()).toEqual(all)
    await sweep(db(), NOW.getTime() + CLOSED_TRADE_MS + 1000)
    expect(await left()).toEqual([waiting.id])
    // Sigue guardado para el panel, pero sus personas ya no lo leen.
    expect((await read(waiting.lin, waiting.id, at(CLOSED_TRADE_MS + 1000))).status).toBe(404)
    await sweep(db(), NOW.getTime() + CLOSED_TRADE_MS + REPORTED_WAIT_MS + 1000)
    expect(await left()).toEqual([])
  })
})

describe('bloquear a alguien', () => {
  it.each(['open', 'accepted'] as const)(
    'cancela el que tengan en marcha (%s), sin dejar ningún paso, y libera las almas',
    async (status) => {
      const { lin, kiwi, id } = await open(status === 'accepted' ? accepted : {})
      const third = await fixtures.person('Yugo', { souls: { 101: 2 } })
      const [other, own] = await Promise.all([
        fixtures.trade(third, kiwi, { from: soul(101), to: soul(102) }),
        fixtures.trade(lin, third, {}),
      ])
      expect((await mute(lin, kiwi)).status).toBe(204)
      // Lo que quien bloquea tiene con otra persona sigue.
      expect((await rowOf(own.id))!.status).toBe('open')
      expect(await rowOf(id)).toMatchObject({ status: 'cancelled', closedAt: expect.any(Date) })
      expect(await kinds(id)).toEqual([])
      expect((await rowOf(other.id))!.status).toBe('open')
      // Ninguna de las dos lo ve ni puede volver a ofrecer.
      for (const who of [lin, kiwi]) expect((await read(who, id)).status).toBe(404)
      expect((await mine(lin)).map((trade) => trade.id)).toEqual([own.id])
      expect((await offer(lin, kiwi)).status).toBe(404)
      expect((await offer(kiwi, lin)).status).toBe(404)
      // Al desbloquear no vuelve, y su sitio queda libre para otro.
      await unmute(lin, kiwi)
      expect((await read(kiwi, id)).body.trade).toMatchObject({ state: 'cancelled', unread: false })
      expect((await offer(lin, kiwi)).status).toBe(201)
    },
  )

  describe('quien ya había confirmado', () => {
    const has = async (who: Trader) =>
      [...(await soulsOf(db(), who.profile, [101, 102], NOW))]
        .map(([soul, { count }]) => [soul, count])
        .sort()
    const confirmed = async () => {
      const trade = await open(accepted)
      expect((await act(trade.lin, trade.id, 'confirm')).status).toBe(200)
      expect(await has(trade.lin)).toEqual([
        [101, 1],
        [102, 1],
      ])
      return trade
    }

    it('al desbloquear aún puede deshacerlo en su lista', async () => {
      const { lin, kiwi, id } = await confirmed()
      await mute(kiwi, lin)
      expect((await act(kiwi, id, 'undo')).status).toBe(404)
      await unmute(kiwi, lin)
      expect((await read(lin, id)).body.trade).toMatchObject({ state: 'cancelled', canUndo: true })
      expect((await act(lin, id, 'undo')).status).toBe(200)
      expect(await has(lin)).toEqual([[101, 2]])
      expect((await read(lin, id)).body.trade).toMatchObject({ state: 'cancelled', canUndo: false })
    })

    // Su lista es suya. Todo lo demás responde como si el intercambio no existiera.
    it.each([
      ['la otra persona la bloquea', (lin: Trader, kiwi: Trader) => mute(kiwi, lin)],
      [
        'el panel bloquea a la otra en los comentarios',
        (_: Trader, kiwi: Trader) => blockMember(db(), kiwi.id, 'panel'),
      ],
      [
        'el panel bloquea la cuenta de la otra',
        (_: Trader, kiwi: Trader) => blockAccount(db(), ADMIN, { memberId: kiwi.id }),
      ],
    ])('lo deshace una vez aunque %s, sin que nadie se entere', async (_name, block) => {
      const { lin, kiwi, id } = await confirmed()
      const steps = await kinds(id)
      await block(lin, kiwi)
      const undone = await act(lin, id, 'undo')
      expect(undone).toMatchObject({ status: 200, body: { id, progress: expect.any(Object) } })
      expect(undone.body.trade).toBeUndefined()
      expect(await has(lin)).toEqual([[101, 2]])
      expect(await kinds(id)).toEqual(steps)
      for (const again of ['undo', 'confirm', 'not_done']) {
        expect(await act(lin, id, again)).toMatchObject({ status: 404 })
      }
      expect((await read(lin, id)).status).toBe(404)
      expect(await has(lin)).toEqual([[101, 2]])
    })
  })

  it('lo ya cerrado o caducado se queda como estaba', async () => {
    const { lin, kiwi, id } = await open({ status: 'rejected', closedAt: NOW })
    const old = new Date(NOW.getTime() - 1000)
    const expired = await fixtures.trade(kiwi, lin, {}, { expiresAt: old })
    await mute(kiwi, lin)
    expect(await rowOf(id)).toMatchObject({ status: 'rejected', closedAt: NOW })
    expect(await rowOf(expired.id)).toMatchObject({ status: 'open', closedAt: null })
  })

  it('con el tablero apagado se bloquea igual; con los dos apagados no existe', async () => {
    const [lin, kiwi] = await people()
    const list = (extra: Extra = {}) =>
      call('GET', lin, (request, _, deps) => handleBoardMutes(request, deps), '', undefined, extra)
    expect((await mute(lin, kiwi)).status).toBe(204)
    expect((await list()).body.people).toHaveLength(1)
    expect((await unmute(lin, kiwi)).status).toBe(204)
    expect((await list()).body.people).toEqual([])
    const off = { env: { ...ENV, TRADES_ENABLED: '' } }
    expect((await list(off)).status).toBe(404)
    expect((await call('PUT', lin, handleBoardMute, kiwi.profile, undefined, off)).status).toBe(404)
    expect(
      (await call('DELETE', lin, handleBoardUnmute, kiwi.profile, undefined, off)).status,
    ).toBe(404)
    // El resto del tablero sigue apagado.
    const board = await call('GET', lin, (request, _, deps) => handleBoardList(request, deps), '')
    expect(board.status).toBe(404)
  })
})

describe('el panel bloquea a alguien', () => {
  it.each(PANEL_BLOCKS)('%s: se cancela todo lo suyo en marcha', async (_, block) => {
    const { lin, kiwi, id } = await open(accepted)
    const third = await fixtures.person('Yugo', { souls: { 101: 2 } })
    const [got, done, apart] = await Promise.all([
      fixtures.trade(third, lin, { from: soul(101), to: soul(102) }),
      fixtures.trade(lin, third, {}, { status: 'done', closedAt: NOW }),
      fixtures.trade(third, kiwi, { from: soul(101), to: soul(102) }),
    ])
    await block(lin.id)
    const states = await Promise.all([id, got.id, done.id, apart.id].map(rowOf))
    expect(states.map((row) => row!.status)).toEqual(['cancelled', 'cancelled', 'done', 'open'])
    expect(await kinds(id)).toEqual([])
    // Repetirlo no cambia cuándo se cerró.
    await block(lin.id)
    expect(await rowOf(id)).toEqual(states[0])
  })

  // Con la cuenta bloqueada, la cookie de una sesión cerrada aún vale 5 minutos.
  it.each(PANEL_BLOCKS)('%s: no ofrece, no escribe y no publica nada más', async (_, block) => {
    const { lin, id } = await open({ status: 'disputed', closedAt: NOW })
    const yugo = await fixtures.person('Yugo', { souls: { 102: 2 } })
    await block(lin.id)
    const { now } = at(0)
    const sides = { gives: soul(101), gets: soul(102), note: null }
    const refused = { ok: false, error: 'blocked' }
    expect(
      await makeOffer(db(), lin.id, { profileId: lin.profile, to: yugo.profile, ...sides }, now),
    ).toEqual(refused)
    expect(await sendMessage(db(), lin.id, id, 'Hola', now)).toEqual(refused)
    expect(await changeList(db(), lin.id, lin.profile, { listed: true }, now)).toBe('blocked')
  })

  it('al desbloquear de los comentarios, lo cancelado no vuelve', async () => {
    const { lin, kiwi, id } = await open()
    await blockMember(db(), lin.id, 'panel')
    expect((await read(kiwi, id)).status).toBe(404)
    await unblockMember(db(), lin.id)
    expect((await read(kiwi, id)).body.trade).toMatchObject({ state: 'cancelled' })
  })
})

describe('a la vez', () => {
  /** Retiene `hold`, lanza `job` hasta que espere ahí, y suelta. */
  async function racing<T>(hold: (tx: Tx) => Promise<unknown>, job: () => Promise<T>): Promise<T> {
    let running!: Promise<T>
    await db().transaction(async (tx) => {
      await hold(tx)
      running = job()
      await untilSomeoneWaits(tx)
    })
    return running
  }
  const holdProfile = (who: Trader) => (tx: Tx) =>
    tx.execute(sql`select 1 from member_profile where id = ${who.profile} for no key update`)

  it('una oferta que se guarda mientras la bloquean se cancela', async () => {
    const [lin, kiwi] = await people()
    let id = ''
    await racing(
      async (tx) => {
        await holdProfile(kiwi)(tx)
        const [trade] = await tx
          .insert(memberTrade)
          .values({
            server: lin.server,
            fromMemberId: kiwi.id,
            fromProfileId: kiwi.profile,
            toMemberId: lin.id,
            toProfileId: lin.profile,
            createdAt: NOW,
            expiresAt: accepted.expiresAt,
          })
          .returning()
        id = trade!.id
      },
      () => mute(lin, kiwi),
    )
    expect((await rowOf(id))!.status).toBe('cancelled')
  })

  it.each(PANEL_BLOCKS)(
    'una oferta a medias mientras el panel la bloquea (%s) no queda en marcha',
    async (_, block) => {
      // La oferta toma los personajes por id: con el de la otra persona antes, espera sin ninguno.
      let [lin, kiwi] = await people()
      while (kiwi.profile > lin.profile) [lin, kiwi] = await people()
      let both!: Promise<unknown>[]
      await db().transaction(async (tx) => {
        await holdProfile(kiwi)(tx)
        const offered = offer(lin, kiwi)
        await untilSomeoneWaits(tx)
        const blocked = block(lin.id)
        both = [offered, blocked]
        // El bloqueo espera a la oferta. Si no la esperara, aquí ya habría terminado.
        await Promise.race([blocked, untilSomeoneWaits(tx, 2)])
      })
      await Promise.all(both)
      const rows = await db()
        .select({ status: memberTrade.status })
        .from(memberTrade)
        .where(eq(memberTrade.fromMemberId, lin.id))
      expect(rows).toEqual([{ status: 'cancelled' }])
    },
  )

  it('uno que termina mientras se bloquea se queda como terminó', async () => {
    const { lin, kiwi, id } = await open(accepted)
    const done = { status: 'done' as const, closedAt: NOW }
    await racing(
      (tx) => tx.update(memberTrade).set(done).where(eq(memberTrade.id, id)),
      () => mute(lin, kiwi),
    )
    expect(await rowOf(id)).toMatchObject(done)
  })

  it('reportar uno que se está borrando, o bloquear a quien se va: no existe', async () => {
    const { lin, kiwi, id } = await open({ status: 'rejected', closedAt: NOW })
    const reported = await racing(
      (tx) => tx.delete(memberTrade).where(eq(memberTrade.id, id)),
      () => report(lin, id),
    )
    expect(reported.status).toBe(404)
    const muted = await racing(
      (tx) => tx.delete(member).where(eq(member.id, kiwi.id)),
      () => mute(lin, kiwi),
    )
    expect(muted.status).toBe(404)
    const block = racing(
      (tx) => tx.delete(member).where(eq(member.id, lin.id)),
      () => blockAccount(db(), ADMIN, { memberId: lin.id }),
    )
    await expect(block).resolves.toBeUndefined()
    expect(captureException).not.toHaveBeenCalled()
  })

  it('ofrecer, aceptar y bloquearse a la vez: nunca queda uno en marcha con un bloqueo', async () => {
    for (let round = 0; round < 6; round++) {
      const { lin, kiwi, id } = await open()
      const again = await fixtures.character(kiwi.id, 'Otra', { souls: { 102: 2 }, listed: true })
      await Promise.all([
        act(kiwi, id, 'accept'),
        offer(lin, { ...kiwi, profile: again }),
        mute(kiwi, lin),
        mute(lin, kiwi),
      ])
      const rows = await db()
        .select({ status: memberTrade.status })
        .from(memberTrade)
        .where(eq(memberTrade.fromMemberId, lin.id))
      expect(rows.length).toBeGreaterThan(0)
      expect(rows.every((row) => row.status === 'cancelled')).toBe(true)
    }
    expect(captureException).not.toHaveBeenCalled()
  }, 30_000)

  it('el panel bloquea a alguien mientras las demás eliminan su cuenta o ofrecen: sin errores', async () => {
    for (let round = 0; round < 6; round++) {
      const { lin, kiwi } = await open(accepted)
      const others = await Promise.all(
        ['Uno', 'Dos', 'Tres'].map((name) => fixtures.person(name, { souls: { 101: 3 } })),
      )
      await Promise.all(
        others.map((one) => fixtures.trade(one, lin, { from: soul(101), to: soul(102) })),
      )
      const gone = [kiwi, others[0]!]
      await Promise.all([
        blockMember(db(), lin.id, 'panel'),
        offer(others[1]!, kiwi),
        ...gone.map(({ id, email }) =>
          deleteAccountData(db(), { memberId: id, email, rateKeys: [] }),
        ),
      ])
      const rows = await db()
        .select({ status: memberTrade.status })
        .from(memberTrade)
        .where(eq(memberTrade.toMemberId, lin.id))
      expect(rows.map((row) => row.status)).toEqual(['cancelled', 'cancelled'])
    }
    expect(captureException).not.toHaveBeenCalled()
  }, 30_000)
})

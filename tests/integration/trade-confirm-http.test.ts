import { randomUUID } from 'node:crypto'

import { asc, eq, sql } from '@payloadcms/db-postgres/drizzle'
import { testUtils } from 'better-auth/plugins'
import type { Payload } from 'payload'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'

import { openStream, tell } from '@/lib/live/hub'
import { deleteAccountData } from '@/lib/members/account-data'
import { createMemberAuth } from '@/lib/members/auth'
import { MAX_ROWS_PER_PROFILE, writeEntries } from '@/lib/members/progress'
import {
  memberEntitlement,
  memberProgress,
  memberTrade,
  memberTradeChange,
  memberTradeEvent,
} from '@/lib/members/schema'
import {
  handleMyTrades,
  handleTrade,
  handleTradeMessage,
  handleTradeState,
  type TradeDeps,
} from '@/lib/trades/http'
import type { TradeCard, TradeDetail } from '@/lib/trades/mine'
import { CLOSED_TRADE_MS, CONFIRM_TTL_MS } from '@/lib/trades/rules'
import { soulsOf } from '@/lib/trades/store'

import { untilSomeoneWaits, type Tx } from './fixtures/locks'
import { tradeFixtures, type Souls, type Trader } from './fixtures/trades'
import { startPayload } from './payload'

// Confirmar un cambio de almas hecho en el juego, deshacerlo y decir que no se hizo (C2), por HTTP y
// con sesiones reales. Cada confirmación cambia solo la lista de quien confirma, y se puede deshacer.
const ORIGIN = 'http://localhost:3000'
const ENV = {
  BETTER_AUTH_SECRET: 'secreto-de-pruebas-de-integracion-de-miembros-0123456789',
  BETTER_AUTH_URL: ORIGIN,
  MEMBERS_ENABLED: '1',
  TRADES_ENABLED: '1',
}
const NOW = new Date()
const SOULS = [101, 102, 103, 104]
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
afterAll(async () => {
  await fixtures.cleanup()
  await payload.destroy()
})

type Extra = Partial<TradeDeps>
type Entry = { kind: string; key: string; value: unknown; at: number; removed: boolean }
type Body = {
  id?: string
  error?: string
  trade?: TradeDetail
  trades?: TradeCard[]
  progress?: { profile: string; entries: Entry[] }
}
type Handler = (request: Request, id: string, deps: TradeDeps) => Promise<Response>

async function call(who: Trader, handler: Handler, id: string, body?: unknown, extra: Extra = {}) {
  const { test } = await auth.$context
  const headers = new Headers(await test.getAuthHeaders({ userId: who.id }))
  if (body !== undefined) {
    headers.set('content-type', 'application/json')
    headers.set('origin', ORIGIN)
  }
  const init = body === undefined ? {} : { method: 'POST', body: JSON.stringify(body) }
  const response = await handler(
    new Request(`${ORIGIN}/api/intercambios/${id}`, { ...init, headers }),
    id,
    { auth, db: db(), env: ENV, now: at(0).now, souls: async () => SOULS, ...extra },
  )
  return { status: response.status, body: (await response.json()) as Body }
}
const act = (who: Trader, id: string, action: string, extra: Extra = {}) =>
  call(who, handleTradeState, id, { round: 1, action }, extra)
const read = async (who: Trader, id: string, extra: Extra = {}) =>
  (await call(who, handleTrade, id, undefined, extra)).body.trade
const cards = async (who: Trader) =>
  (await call(who, (request, _, deps) => handleMyTrades(request, deps), '')).body.trades!

const side = (souls: Souls) =>
  Object.entries(souls).map(([id, quantity]) => ({ monsterId: Number(id), quantity }))

type Options = {
  lin?: Parameters<typeof fixtures.person>[1]
  kiwi?: Parameters<typeof fixtures.person>[1]
  gives?: Souls
  gets?: Souls
}
/** Un cambio aceptado: Lin da el 101 y Kiwi el 102, si no se dice otra cosa. */
async function accepted(
  { lin, kiwi, gives = { 101: 1 }, gets = { 102: 1 } }: Options = {},
  values: Partial<typeof memberTrade.$inferInsert> = {},
) {
  const [one, other] = await Promise.all([
    fixtures.person('Lin', { souls: { 101: 3 }, ...lin }),
    fixtures.person('Kiwi', { souls: { 102: 2 }, ...kiwi }),
  ])
  const expiresAt = new Date(NOW.getTime() + CONFIRM_TTL_MS)
  const { id } = await fixtures.trade(
    one,
    other,
    { from: side(gives), to: side(gets) },
    { status: 'accepted', expiresAt, ...values },
  )
  return { lin: one, kiwi: other, id }
}

const rowsOf = (who: Trader) =>
  db()
    .select()
    .from(memberProgress)
    .where(eq(memberProgress.profileId, who.profile))
    .orderBy(memberProgress.key)
/** Cuántas tiene de cada alma, como las cuenta su lista. */
const countsOf = async (who: Trader) =>
  Object.fromEntries(
    (await rowsOf(who))
      .filter((row) => !row.removed)
      .map((row) => [row.key, (row.value as { n?: number }).n ?? 1]),
  )
const setCount = (who: Trader, soul: number, n: number, when: number) =>
  writeEntries(db(), who.profile, [
    {
      kind: 'soul',
      key: String(soul),
      value: n > 1 ? { n } : n === 1 ? true : {},
      at: NOW.getTime() + when,
      removed: n === 0,
    },
  ])
const kinds = async (id: string) =>
  (
    await db()
      .select({ kind: memberTradeEvent.kind })
      .from(memberTradeEvent)
      .where(eq(memberTradeEvent.tradeId, id))
      .orderBy(asc(memberTradeEvent.createdAt))
  ).map((event) => event.kind)
const row = async (id: string) =>
  (await db().select().from(memberTrade).where(eq(memberTrade.id, id)))[0]
const endPremium = (who: Trader) =>
  db().delete(memberEntitlement).where(eq(memberEntitlement.memberId, who.id))

const removeAccount = (who: Trader) =>
  deleteAccountData(db(), { memberId: who.id, email: who.email, rateKeys: [] })

describe('confirmar', () => {
  it('antes de confirmar dice cómo quedaría la lista propia, sin tocarla', async () => {
    const { lin, kiwi, id } = await accepted()
    expect(await read(lin, id)).toMatchObject({
      confirmed: { me: false, them: false },
      changes: [
        { monsterId: 101, before: 3, after: 2 },
        { monsterId: 102, before: 0, after: 1 },
      ],
      canUndo: false,
    })
    expect((await read(kiwi, id))!.changes).toEqual([
      { monsterId: 101, before: 0, after: 1 },
      { monsterId: 102, before: 2, after: 1 },
    ])
    expect(await countsOf(lin)).toEqual({ 101: 3 })
  })

  it('cambia solo la lista de quien confirma, y devuelve lo que cambió', async () => {
    const { lin, kiwi, id } = await accepted()
    const theirs = await rowsOf(kiwi)
    const done = await act(lin, id, 'confirm', at(1000))
    expect(done).toMatchObject({
      status: 200,
      body: {
        id,
        trade: { state: 'accepted', confirmed: { me: true, them: false }, canUndo: true },
      },
    })
    const when = NOW.getTime() + 1000
    expect(done.body.progress).toEqual({
      profile: lin.profile,
      entries: [
        { kind: 'soul', key: '101', value: { n: 2 }, at: when, removed: false },
        { kind: 'soul', key: '102', value: true, at: when, removed: false },
      ],
    })
    expect(await countsOf(lin)).toEqual({ 101: 2, 102: 1 })
    expect(await rowsOf(kiwi)).toEqual(theirs)
    expect(done.body.trade!.changes).toEqual([
      { monsterId: 101, before: 3, after: 2 },
      { monsterId: 102, before: 0, after: 1 },
    ])
    expect(await kinds(id)).toEqual(['confirm'])
  })

  it('a la otra persona le dice que falta la suya, y se la pone entre lo pendiente', async () => {
    const { lin, kiwi, id } = await accepted()
    const nox = await fixtures.person('Nox')
    const other = await fixtures.trade(nox, kiwi, {}, { status: 'accepted' })
    await act(lin, id, 'confirm', at(1000))
    // El otro cambió después, pero no espera nada de Kiwi.
    expect((await call(nox, handleTradeMessage, other.id, { body: 'Hola' }, at(2000))).status).toBe(
      201,
    )
    expect((await cards(kiwi)).map((one) => one.id)).toEqual([id, other.id])
    const [card] = await cards(kiwi)
    expect(card).toMatchObject({ confirmed: { me: false, them: true }, unread: true })
  })

  it('cuando confirman las dos queda hecho, y ya no se deshace', async () => {
    const { lin, kiwi, id } = await accepted()
    await act(lin, id, 'confirm', at(1000))
    const done = await act(kiwi, id, 'confirm', at(2000))
    expect(done.body.trade).toMatchObject({
      state: 'done',
      confirmed: { me: true, them: true },
      canUndo: false,
    })
    expect(await countsOf(kiwi)).toEqual({ 101: 1, 102: 1 })
    expect((await row(id))!.closedAt!.getTime()).toBe(NOW.getTime() + 2000)
    for (const who of [lin, kiwi]) {
      expect((await act(who, id, 'undo', at(3000))).body.error).toBe('not_now')
    }
    expect(await countsOf(lin)).toEqual({ 101: 2, 102: 1 })
  })

  it('las dos a la vez: queda hecho, con las dos listas al día', async () => {
    const { lin, kiwi, id } = await accepted()
    const both = await Promise.all([act(lin, id, 'confirm'), act(kiwi, id, 'confirm')])
    expect(both.map((one) => one.status)).toEqual([200, 200])
    expect((await row(id))!.status).toBe('done')
    expect([await countsOf(lin), await countsOf(kiwi)]).toEqual([
      { 101: 2, 102: 1 },
      { 101: 1, 102: 1 },
    ])
  })

  it('dos veces la misma persona solo cuenta una', async () => {
    const { lin, id } = await accepted()
    const twice = await Promise.all([act(lin, id, 'confirm'), act(lin, id, 'confirm')])
    expect(twice.map((one) => one.status).sort()).toEqual([200, 409])
    expect(await countsOf(lin)).toEqual({ 101: 2, 102: 1 })
  })

  it('resta de lo que hay ahora, aunque cambiara en otra pestaña con la hora adelantada', async () => {
    const { lin, id } = await accepted()
    await setCount(lin, 101, 7, 60_000)
    const { progress } = (await act(lin, id, 'confirm', at(1000))).body
    expect(await countsOf(lin)).toEqual({ 101: 6, 102: 1 })
    // Gana a lo guardado, y el navegador, que mezcla con la misma regla, se queda con lo mismo.
    expect(progress!.entries[0]).toMatchObject({ value: { n: 6 }, at: NOW.getTime() + 60_001 })
  })

  it('un contador que cambia mientras espera cuenta', async () => {
    const { lin, id } = await accepted()
    let waiting: ReturnType<typeof act>
    await db().transaction(async (tx: Tx) => {
      await tx.execute(
        sql`select 1 from member_profile where id = ${lin.profile}::uuid for no key update`,
      )
      waiting = act(lin, id, 'confirm')
      await untilSomeoneWaits(tx)
      await writeEntries(tx, lin.profile, [
        { kind: 'soul', key: '101', value: { n: 9 }, at: NOW.getTime() + 5, removed: false },
      ])
    })
    expect((await waiting!).status).toBe(200)
    expect(await countsOf(lin)).toEqual({ 101: 8, 102: 1 })
  })

  it('no baja de cero ni pasa del tope, y un alma quitada vuelve a contar', async () => {
    const { lin, id } = await accepted({
      lin: { souls: { 101: 1, 102: 998 } },
      gives: { 101: 3 },
      gets: { 102: 5, 103: 2 },
    })
    await setCount(lin, 103, 0, 10)
    await act(lin, id, 'confirm', at(1000))
    expect(await countsOf(lin)).toEqual({ 102: 999, 103: 2 })
    await act(lin, id, 'undo', at(2000))
    expect(await countsOf(lin)).toEqual({ 101: 1, 102: 998 })
  })

  it('la misma alma en los dos lados cuenta la diferencia', async () => {
    const { lin, id } = await accepted({ gives: { 101: 2 }, gets: { 101: 1 } })
    await act(lin, id, 'confirm')
    expect(await countsOf(lin)).toEqual({ 101: 2 })
  })

  it('sin Premium marca lo que faltaba y no toca lo que da; deshacer quita solo eso', async () => {
    const { lin, id } = await accepted({
      lin: { premium: false, listed: false, souls: { 101: 1, 103: 1 } },
      gets: { 102: 2, 103: 1 },
    })
    expect((await read(lin, id))!.changes).toEqual([{ monsterId: 102, before: 0, after: 1 }])
    await act(lin, id, 'confirm', at(1000))
    expect(await countsOf(lin)).toEqual({ 101: 1, 102: 1, 103: 1 })
    await act(lin, id, 'undo', at(2000))
    expect(await countsOf(lin)).toEqual({ 101: 1, 103: 1 })
  })

  it('con un personaje de solo lectura confirma, pero su lista no cambia', async () => {
    const { lin, kiwi, id } = await accepted({ lin: { premium: false, souls: { 101: 1 } } })
    const second = await fixtures.character(lin.id, 'La otra', { souls: { 101: 1 } })
    await db().update(memberTrade).set({ fromProfileId: second }).where(eq(memberTrade.id, id))
    const done = await act(lin, id, 'confirm')
    expect(done.body).toMatchObject({
      trade: { confirmed: { me: true }, changes: [], canUndo: true },
      progress: { profile: second, entries: [] },
    })
    expect(await countsOf({ ...lin, profile: second })).toEqual({ 101: 1 })
    expect((await act(lin, id, 'undo')).body).toMatchObject({
      trade: { confirmed: { me: false } },
      progress: { profile: second, entries: [] },
    })
    await act(lin, id, 'confirm')
    expect((await act(kiwi, id, 'confirm')).body.trade!.state).toBe('done')
  })

  it('con la lista llena no confirma ni cambia nada a medias', async () => {
    const { lin, id } = await accepted()
    await db().execute(sql`insert into member_progress (profile_id, kind, key, value, at)
      select ${lin.profile}::uuid, 'prereq', 'x:' || n, 'true'::jsonb, 1
      from generate_series(1, ${MAX_ROWS_PER_PROFILE - 1}) as n`)
    const refused = await act(lin, id, 'confirm')
    expect(refused).toMatchObject({ status: 409, body: { error: 'list_full' } })
    expect((await rowsOf(lin)).find((one) => one.key === '101')!.value).toEqual({ n: 3 })
    expect(await row(id)).toMatchObject({ status: 'accepted', fromConfirmedAt: null })
    expect(await kinds(id)).toEqual([])
  })

  it.each<[string, Partial<typeof memberTrade.$inferInsert>, string]>([
    ['una oferta sin aceptar', { status: 'open' }, 'not_now'],
    ['uno cancelado', { status: 'cancelled', closedAt: NOW }, 'closed'],
    ['uno que caducó sin confirmar', { expiresAt: NOW }, 'closed'],
  ])('%s no se confirma', async (_, values, error) => {
    const { lin, id } = await accepted({}, values)
    expect((await act(lin, id, 'confirm')).body.error).toBe(error)
    expect(await countsOf(lin)).toEqual({ 101: 3 })
  })

  it('otra persona no confirma ni deshace lo de nadie', async () => {
    const { id } = await accepted()
    const nox = await fixtures.person('Nox')
    for (const action of ['confirm', 'undo', 'not_done']) {
      expect(await act(nox, id, action)).toMatchObject({
        status: 404,
        body: { error: 'not_found' },
      })
    }
  })
})

describe('deshacer', () => {
  it('devuelve la diferencia, quita la confirmación y deja confirmar otra vez', async () => {
    const { lin, kiwi, id } = await accepted()
    await act(lin, id, 'confirm', at(1000))
    const undone = await act(lin, id, 'undo', at(2000))
    expect(undone.body).toMatchObject({
      trade: { state: 'accepted', confirmed: { me: false, them: false }, canUndo: false },
      progress: {
        profile: lin.profile,
        entries: [
          { key: '101', value: { n: 3 }, removed: false },
          { key: '102', value: {}, removed: true },
        ],
      },
    })
    expect(await countsOf(lin)).toEqual({ 101: 3 })
    expect((await act(lin, id, 'undo', at(3000))).body.error).toBe('not_now')
    // Vuelve a estar prometida hasta que confirme.
    const souls = await soulsOf(db(), lin.profile, SOULS, NOW)
    expect(souls.get(101)).toMatchObject({ count: 3, promised: 1 })
    expect((await act(lin, id, 'confirm', at(4000))).status).toBe(200)
    expect((await act(kiwi, id, 'confirm', at(5000))).body.trade!.state).toBe('done')
    expect(await countsOf(lin)).toEqual({ 101: 2, 102: 1 })
    expect(await kinds(id)).toEqual(['confirm', 'undo', 'confirm', 'confirm'])
  })

  it('con el contador cambiado después, no vuelve al número de antes', async () => {
    const { lin, id } = await accepted()
    await act(lin, id, 'confirm', at(1000))
    await setCount(lin, 101, 5, 1500)
    await setCount(lin, 102, 4, 1500)
    await act(lin, id, 'undo', at(2000))
    expect(await countsOf(lin)).toEqual({ 101: 6, 102: 3 })
  })

  it('la segunda vez deshace lo de la segunda, no lo de la primera', async () => {
    const { lin, id } = await accepted()
    await act(lin, id, 'confirm', at(1000))
    await act(lin, id, 'undo', at(2000))
    await setCount(lin, 101, 0, 2500)
    await act(lin, id, 'confirm', at(3000))
    expect(await countsOf(lin)).toEqual({ 102: 1 })
    await act(lin, id, 'undo', at(4000))
    expect(await countsOf(lin)).toEqual({})
  })

  it('vale con el Premium terminado: es lo que la confirmación cambió', async () => {
    const { lin, id } = await accepted()
    await act(lin, id, 'confirm', at(1000))
    expect(await countsOf(lin)).toEqual({ 101: 2, 102: 1 })
    await endPremium(lin)
    await act(lin, id, 'undo', at(2000))
    expect(await countsOf(lin)).toEqual({ 101: 3 })
  })

  it('también en un personaje que quedó de solo lectura al terminar el Premium', async () => {
    const { lin, kiwi } = await accepted({}, { status: 'rejected', closedAt: NOW })
    const second = {
      ...lin,
      profile: await fixtures.character(lin.id, 'Yugo', { souls: { 101: 3 } }),
    }
    const { id } = await fixtures.trade(
      second,
      kiwi,
      { from: side({ 101: 1 }), to: side({ 102: 1 }) },
      { status: 'accepted', expiresAt: new Date(NOW.getTime() + CONFIRM_TTL_MS) },
    )
    await act(second, id, 'confirm', at(1000))
    expect(await countsOf(second)).toEqual({ 101: 2, 102: 1 })
    await endPremium(lin)
    expect((await act(second, id, 'undo', at(2000))).status).toBe(200)
    expect(await countsOf(second)).toEqual({ 101: 3 })
    // Confirmar otra vez ya no la cambia.
    await act(second, id, 'confirm', at(3000))
    expect(await countsOf(second)).toEqual({ 101: 3 })
  })

  it('se avisa en vivo a la otra persona, salvo si ya se cerró', async () => {
    const { lin, kiwi, id } = await accepted()
    const open = openStream({ memberId: kiwi.id, sessionId: randomUUID() })!
    open.admit()
    const reader = open.stream.getReader()
    let seen = ''
    void (async () => {
      for (;;) {
        const { done, value } = await reader.read()
        if (done) return
        seen += new TextDecoder().decode(value)
      }
    })()
    // Van en orden por la misma conexión: con la marca leída, llegó todo lo de antes.
    const heard = async () => {
      const mark = randomUUID()
      tell([kiwi.id], { topic: 'marca', id: mark })
      await vi.waitFor(() => expect(seen).toContain(mark))
      return seen.split(id).length - 1
    }
    await act(lin, id, 'confirm', at(1000))
    await act(lin, id, 'undo', at(2000))
    expect(await heard()).toBe(2)
    await act(lin, id, 'confirm', at(3000))
    expect(await heard()).toBe(3)
    expect((await act(lin, id, 'undo', at(CONFIRM_TTL_MS + 1000))).status).toBe(200)
    expect(await heard()).toBe(3)
    open.close()
  })

  it('si la otra persona no confirmó en 7 días, se cierra y aún se deshace, una vez', async () => {
    const { lin, kiwi, id } = await accepted()
    await act(lin, id, 'confirm')
    const late = CONFIRM_TTL_MS + 1000
    expect(await read(lin, id, at(late))).toMatchObject({ state: 'unconfirmed', canUndo: true })
    expect(await read(kiwi, id, at(late))).toMatchObject({ canUndo: false, changes: [] })
    const undone = await act(lin, id, 'undo', at(late))
    expect(undone.body.trade).toMatchObject({ state: 'unconfirmed', canUndo: false })
    expect(await countsOf(lin)).toEqual({ 101: 3 })
    // Solo cambia su lista: a la otra persona no le cuenta nada, ni le queda nada sin leer.
    expect(await kinds(id)).toEqual(['confirm'])
    expect((await act(lin, id, 'undo', at(late))).body.error).toBe('not_now')
    expect((await act(kiwi, id, 'undo', at(late))).body.error).toBe('not_now')
    const gone = await act(lin, id, 'undo', at(CONFIRM_TTL_MS + CLOSED_TRADE_MS + 1))
    expect(gone.status).toBe(404)
  })
})

describe('no se hizo', () => {
  it('si la otra persona había confirmado, no coinciden: se habla y ella deshace', async () => {
    const { lin, kiwi, id } = await accepted()
    await act(lin, id, 'confirm', at(1000))
    const said = await act(kiwi, id, 'not_done', at(2000))
    expect(said.body).toMatchObject({ trade: { state: 'disputed', canUndo: false, changes: [] } })
    expect(said.body.progress).toBeUndefined()
    expect(await countsOf(kiwi)).toEqual({ 102: 2 })
    expect(await kinds(id)).toEqual(['confirm', 'not_done'])
    expect(await read(lin, id, at(3000))).toMatchObject({ canUndo: true, unread: true })
    expect((await call(lin, handleTradeMessage, id, { body: '¿Y eso?' }, at(3500))).status).toBe(
      201,
    )
    expect((await act(kiwi, id, 'confirm', at(4000))).body.error).toBe('closed')
    expect((await act(lin, id, 'undo', at(4000))).body.trade).toMatchObject({
      state: 'disputed',
      canUndo: false,
    })
    expect(await countsOf(lin)).toEqual({ 101: 3 })
  })

  it('si nadie había confirmado, el cambio se cancela y nada cambia', async () => {
    const { lin, id } = await accepted()
    expect((await act(lin, id, 'not_done')).body.trade!.state).toBe('cancelled')
    expect(await kinds(id)).toEqual(['cancel'])
    expect(await countsOf(lin)).toEqual({ 101: 3 })
  })

  it('quien ya confirmó no dice que no se hizo sin deshacerlo antes', async () => {
    const { lin, id } = await accepted()
    await act(lin, id, 'confirm')
    expect((await act(lin, id, 'not_done')).body.error).toBe('not_now')
    expect((await row(id))!.status).toBe('accepted')
  })

  it('a la vez que la otra confirma: o no coinciden, o se cancela sin tocar su lista', async () => {
    const { lin, kiwi, id } = await accepted()
    const [confirmed, denied] = await Promise.all([
      act(lin, id, 'confirm'),
      act(kiwi, id, 'not_done'),
    ])
    expect(denied.status).toBe(200)
    const first = confirmed.status === 200
    expect((await row(id))!.status).toBe(first ? 'disputed' : 'cancelled')
    expect(await countsOf(lin)).toEqual(first ? { 101: 2, 102: 1 } : { 101: 3 })
  })

  it('la misma persona confirma y dice que no se hizo a la vez: solo vale una', async () => {
    const { lin, kiwi, id } = await accepted()
    await act(lin, id, 'confirm')
    const [confirmed, denied] = await Promise.all([
      act(kiwi, id, 'confirm'),
      act(kiwi, id, 'not_done'),
    ])
    expect([confirmed.status, denied.status].sort()).toEqual([200, 409])
    const wins = confirmed.status === 200
    expect((await row(id))!.status).toBe(wins ? 'done' : 'disputed')
    expect(await countsOf(kiwi)).toEqual(wins ? { 101: 1, 102: 1 } : { 102: 2 })
  })
})

describe('borrar una cuenta con un cambio aceptado', () => {
  it('el cambio se va y lo que la otra persona confirmó se queda en su lista', async () => {
    const { lin, kiwi, id } = await accepted()
    await act(lin, id, 'confirm')
    await removeAccount(kiwi)
    expect(await row(id)).toBeUndefined()
    expect(await countsOf(lin)).toEqual({ 101: 2, 102: 1 })
    const left = await db()
      .select()
      .from(memberTradeChange)
      .where(eq(memberTradeChange.tradeId, id))
    expect(left).toEqual([])
  })

  it('confirmar mientras se borra la otra cuenta acaba bien de las dos formas', async () => {
    const { lin, kiwi, id } = await accepted()
    const [confirmed] = await Promise.all([act(lin, id, 'confirm'), removeAccount(kiwi)])
    expect([200, 404]).toContain(confirmed.status)
    expect(await row(id)).toBeUndefined()
    expect(await countsOf(lin)).toEqual(confirmed.status === 200 ? { 101: 2, 102: 1 } : { 101: 3 })
  })
})

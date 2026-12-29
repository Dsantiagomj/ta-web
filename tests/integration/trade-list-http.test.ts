import { randomUUID } from 'node:crypto'

import { eq } from '@payloadcms/db-postgres/drizzle'
import { testUtils } from 'better-auth/plugins'
import type { Payload } from 'payload'
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'

import { lockMemberComments } from '@/lib/comments/store'
import { takeLimit } from '@/lib/members/rate-limit'
import { createMemberAuth } from '@/lib/members/auth'
import {
  memberCommentBlock,
  memberEntitlement,
  memberMute,
  memberProfile,
  memberProgress,
  memberTradeHold,
  memberTradeList,
} from '@/lib/members/schema'
import {
  handleMyTrades,
  handleTrade,
  handleTradeList,
  handleTradeListChange,
  handleTradeNews,
  handleTradePeople,
  handleTradePerson,
  handleTradeSummary,
  type TradeDeps,
} from '@/lib/trades/http'
import { TRADE_LIMITS, tradeReadsKey } from '@/lib/trades/rules'

import { tradeFixtures, type Trader } from './fixtures/trades'
import { startPayload } from './payload'

// Publicar las repetidas y buscar gente (C2) por HTTP, con sesiones reales y como lo pediría alguien
// que quiere ver, o cambiar, lo que no le toca. Qué encaja con qué se prueba en trade-match.
const ORIGIN = 'http://localhost:3000'
const ENV = {
  BETTER_AUTH_SECRET: 'secreto-de-pruebas-de-integracion-de-miembros-0123456789',
  BETTER_AUTH_URL: ORIGIN,
  MEMBERS_ENABLED: '1',
  TRADES_ENABLED: '1',
}
const SOULS = [101, 102, 103, 104]
const NOW = new Date()

let payload: Payload
const db = () => payload.db.drizzle
const withSessions = () => createMemberAuth(db(), { env: ENV, plugins: [testUtils()] })
let auth: ReturnType<typeof withSessions>
const almas = tradeFixtures(() => payload, NOW)

beforeAll(async () => {
  payload = await startPayload()
  auth = withSessions()
})
// La base es de todas las pruebas: nadie de otra se cruza en las listas.
beforeEach(async () => {
  await db().delete(memberTradeList)
})
afterAll(async () => {
  await almas.cleanup()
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
  const init = { method: 'PUT', headers, body: JSON.stringify(body) }
  return new Request(`${ORIGIN}/api/intercambios${path}`, init)
}

const answer = async (response: Response) => ({
  status: response.status,
  body: (await response.json()) as Record<string, unknown>,
})
type People = {
  people: { person: { id: string; name: string }; gets: unknown[]; gives: number[] }[]
  next: string | null
  fits?: number
}
const people = async (who: Trader, query = '') =>
  answer(await handleTradePeople(await request(who, `/gente${query}`), deps()))
const names = async (who: Trader, query = '') =>
  ((await people(who, query)).body as unknown as People).people.map((one) => one.person.name)
const person = async (who: Trader, id: string, query = '') =>
  answer(await handleTradePerson(await request(who, `/gente/${id}${query}`), id, deps()))
const summary = async (who: Trader, query = '') =>
  answer(await handleTradeSummary(await request(who, `/resumen${query}`), deps()))
const list = async (who: Trader, query = '') =>
  answer(await handleTradeList(await request(who, `/lista${query}`), deps()))
const change = async (who: Trader, body: unknown, extra: Partial<TradeDeps> = {}) =>
  answer(await handleTradeListChange(await request(who, '/lista', body), deps(extra)))
const isListed = async (profileId: string) =>
  (await db().select().from(memberTradeList).where(eq(memberTradeList.profileId, profileId)))
    .length > 0
const holds = (profileId: string) =>
  db()
    .select({ monsterId: memberTradeHold.monsterId, quantity: memberTradeHold.quantity })
    .from(memberTradeHold)
    .where(eq(memberTradeHold.profileId, profileId))

const routes = {
  '/resumen': handleTradeSummary,
  '/gente': handleTradePeople,
  '/gente/x': (one: Request, extra: TradeDeps) => handleTradePerson(one, randomUUID(), extra),
  '/lista': handleTradeList,
  'PUT /lista': handleTradeListChange,
}

describe.each(Object.entries(routes))('lo que comparten todas: %s', (path, call) => {
  const body = path.startsWith('PUT') ? { listed: true } : undefined
  const ask = (who: Trader | null) => request(who, path.replace('PUT ', ''), body)

  it('apagado no existe, ni pregunta quién es', async () => {
    const lin = await almas.person('Lin')
    const getSession = vi.fn()
    for (const env of [
      { ...ENV, TRADES_ENABLED: '' },
      { ...ENV, TRADES_ENABLED: 'true' },
      { ...ENV, MEMBERS_ENABLED: '' },
    ]) {
      const response = await call(await ask(lin), deps({ env, auth: { api: { getSession } } }))
      expect(response.status).toBe(404)
      expect(await response.text()).toBe('')
    }
    expect(getSession).not.toHaveBeenCalled()
  })

  it('pide cuenta, y no se guarda en ninguna caché', async () => {
    const response = await call(await ask(null), deps())
    expect(response.status).toBe(401)
    expect(await response.text()).toBe('')
    expect(response.headers.get('cache-control')).toBe('private, no-store')
    const mine = await call(await ask(await almas.person('Lin')), deps())
    expect(mine.headers.get('cache-control')).toBe('private, no-store')
  })
})

describe.each([
  ['la gente', people],
  ['el resumen', summary],
  ['la lista propia', list],
  ['una persona', (who: Trader, query: string) => person(who, randomUUID(), query)],
])('con qué personaje se mira: %s', (_, read) => {
  it('uno ajeno o inventado responde lo mismo, y algo que no es un id no vale', async () => {
    const lin = await almas.person('Lin')
    const kiwi = await almas.person('Kiwi')
    const missing = { status: 404, body: { error: 'not_found' } }
    expect(await read(lin, `?profile=${kiwi.profile}`)).toEqual(missing)
    expect(await read(lin, `?profile=${randomUUID()}`)).toEqual(missing)
    expect((await read(lin, '?profile=nada')).status).toBe(400)
  })
})

describe('GET /api/intercambios/gente', () => {
  it('la gente del servidor del personaje que se dice, y del principal sin decirlo', async () => {
    const lin = await almas.person('Lin')
    const other = await almas.character(lin.id, 'La otra de Lin', { server: 'Draconiros' })
    await db()
      .update(memberProfile)
      .set({ isDefault: true })
      .where(eq(memberProfile.id, lin.profile))
    await almas.person('Cerca', { souls: { 101: 2 } })
    await almas.person('Lejos', { souls: { 101: 2 }, server: 'Draconiros' })
    expect(await names(lin)).toEqual(['Cerca'])
    expect(await names(lin, `?profile=${lin.profile}`)).toEqual(['Cerca'])
    expect(await names(lin, `?profile=${other}`)).toEqual(['Lejos'])
  })

  it('por páginas: cuánta gente encaja va solo en la primera', async () => {
    const lin = await almas.person('Lin', { premium: false })
    await db()
      .update(memberProfile)
      .set({ isDefault: true })
      .where(eq(memberProfile.id, lin.profile))
    await Promise.all(
      Array.from({ length: 21 }, (_, i) => almas.person(`P${i}`, { souls: { 101: 2 } })),
    )
    const first = (await people(lin)).body as unknown as People
    expect(first).toMatchObject({ fits: 21, next: expect.any(String) })
    expect(first.people).toHaveLength(20)
    const second = (await people(lin, `?cursor=${first.next}`)).body as unknown as People
    expect(second).toMatchObject({ next: null })
    expect(second).not.toHaveProperty('fits')
    const ids = [...first.people, ...second.people].map((one) => one.person.id)
    expect(new Set(ids).size).toBe(21)
  })

  it('un alma concreta: quién la ofrece y cuántas', async () => {
    const lin = await almas.person('Lin', { souls: { 101: 1 } })
    await db()
      .update(memberProfile)
      .set({ isDefault: true })
      .where(eq(memberProfile.id, lin.profile))
    await almas.person('La ofrece', { souls: { 101: 4 } })
    await almas.person('No la ofrece', { souls: { 102: 4 } })
    expect((await people(lin, '?alma=101')).body).toMatchObject({
      fits: 1,
      people: [{ person: { name: 'La ofrece' }, offers: 3 }],
    })
    expect(await people(lin, '?alma=999')).toEqual({ status: 404, body: { error: 'unknown_soul' } })
  })

  it.each(['?alma=x', '?alma=-1', '?alma=9999999999', '?cursor=nada', '?cursor=1_nada'])(
    'no vale %s',
    async (query) => {
      const lin = await almas.person('Lin')
      expect((await people(lin, query)).status).toBe(400)
    },
  )

  it('no más búsquedas por minuto de las que tocan', async () => {
    const lin = await almas.person('Lin')
    const from = `?profile=${lin.profile}`
    const tries = await Promise.all(
      Array.from({ length: TRADE_LIMITS.search.max + 1 }, () => people(lin, from)),
    )
    expect(tries.filter((one) => one.status === 429)).toEqual([
      { status: 429, body: { error: 'rate_limited' } },
    ])
    // El resumen busca entre la misma gente: cuenta con ellas.
    expect((await summary(lin, from)).status).toBe(429)
  })

  it('las demás lecturas cuentan juntas, con un límite holgado', async () => {
    const lin = await almas.person('Lin')
    const key = tradeReadsKey(lin.id)
    const left = 5
    for (let i = left; i < TRADE_LIMITS.read.max; i += 1) {
      await takeLimit(db(), key, TRADE_LIMITS.read, NOW.getTime())
    }
    const news = async (path: string, call: typeof handleTradeNews) =>
      answer(await call(await request(lin, path), deps()))
    const id = randomUUID()
    const read = () => [
      list(lin),
      person(lin, randomUUID(), `?profile=${lin.profile}`),
      news('/novedades', handleTradeNews),
      news('', handleMyTrades),
      news(`/${id}`, (one, extra) => handleTrade(one, id, extra)),
    ]
    expect((await Promise.all(read())).map((one) => one.status)).toEqual([200, 404, 200, 200, 404])
    expect((await Promise.all(read())).map((one) => one.status)).toEqual(Array(left).fill(429))
    // Buscar gente va aparte.
    expect((await people(lin, `?profile=${lin.profile}`)).status).toBe(200)
  })

  it('una cuenta sin ningún personaje no es un personaje que falte: se le pide el servidor', async () => {
    const lin = await almas.person('Lin')
    await db().delete(memberProfile).where(eq(memberProfile.memberId, lin.id))
    expect(await people(lin)).toEqual({ status: 409, body: { error: 'server_required' } })
    expect(await summary(lin)).toMatchObject({ status: 200, body: { server: null } })
  })

  it('gratis no dice qué le sobra a uno, porque no hay contador', async () => {
    const lin = await almas.person('Lin', { premium: false, souls: { 102: 5 } })
    await almas.person('Kiwi', { souls: { 101: 2 } })
    const { body } = await people(lin, `?profile=${lin.profile}`)
    expect(body).toMatchObject({ people: [{ gives: [] }] })
  })
})

describe('GET /api/intercambios/gente/[profileId]', () => {
  it('todo lo que ofrece, sin nada de su cuenta', async () => {
    const lin = await almas.person('Lin', { souls: { 104: 2 } })
    const kiwi = await almas.person('Kiwi', { souls: { 101: 3, 102: 1 } })
    const { status, body } = await person(lin, kiwi.profile, `?profile=${lin.profile}`)
    expect(status).toBe(200)
    expect(body).toMatchObject({
      person: { id: kiwi.profile, name: 'Kiwi' },
      seen: 'today',
      offers: [{ monsterId: 101, quantity: 2 }],
      gives: [104],
    })
    expect(JSON.stringify(body)).not.toContain(kiwi.id)
    // El alma 102 no le sobra. Sin el id del personaje, que es al azar y puede llevar un «102».
    expect(JSON.stringify(body).replaceAll(kiwi.profile, '')).not.toContain('102')
  })

  it('quien no se puede ver responde como quien no existe', async () => {
    const lin = await almas.person('Lin')
    const hidden = await almas.person('Sin publicar', { listed: false, souls: { 101: 2 } })
    const muted = await almas.person('Me bloqueó', { souls: { 101: 2 } })
    await db().insert(memberMute).values({ memberId: muted.id, mutedId: lin.id })
    const lapsed = await almas.person('Sin Premium', { premium: false, souls: { 101: 2 } })
    const from = `?profile=${lin.profile}`
    const missing = { status: 404, body: { error: 'not_found' } }
    for (const id of [hidden.profile, muted.profile, lapsed.profile, randomUUID(), 'nada']) {
      expect(await person(lin, id, from)).toEqual(missing)
    }
  })
})

describe('GET /api/intercambios/resumen', () => {
  it('quién ofrece cada alma y con cuánta gente se encaja', async () => {
    const lin = await almas.person('Lin', { souls: { 104: 2 } })
    await almas.person('Kiwi', { souls: { 101: 2 } })
    expect((await summary(lin, `?profile=${lin.profile}`)).body).toEqual({
      server: 'Tal Kasha',
      offers: { 101: 1 },
      fits: 1,
      faces: [expect.any(String)],
      waiting: { count: 0, faces: [] },
      kept: {},
    })
  })

  it('con la lista publicada dice cuántas de cada una no ofrece; sin publicar o gratis, nada', async () => {
    const souls = { 101: 5, 102: 2, 103: 2 }
    const lin = await almas.person('Lin', { souls })
    const kiwi = await almas.person('Kiwi')
    await db()
      .insert(memberTradeHold)
      .values({ profileId: lin.profile, monsterId: 101, quantity: 1 })
    const promised = { from: [{ monsterId: 101, quantity: 2 }] }
    await almas.trade(lin, kiwi, promised, { status: 'accepted' })
    const kept = async (who: Trader) => (await summary(who, `?profile=${who.profile}`)).body?.kept
    expect(await kept(lin)).toEqual({ 101: 3 })
    await change(lin, { profileId: lin.profile, listed: false })
    expect(await kept(lin)).toBeNull()
    const zoel = await almas.person('Zoel', { souls, premium: false })
    expect(await kept(zoel)).toBeNull()
  })

  it('las ofertas que esperan respuesta, de cualquiera de sus personajes', async () => {
    const lin = await almas.person('Lin')
    const others = await Promise.all(['Kiwi', 'Bruma'].map((name) => almas.person(name)))
    for (const other of others) await almas.trade(other, lin, {}, { turn: 'to' })
    expect((await summary(lin)).body.waiting).toEqual({
      count: 2,
      faces: [expect.any(String), expect.any(String)],
    })
    expect((await summary(others[0]!)).body.waiting).toEqual({ count: 0, faces: [] })
    const second = await almas.character(lin.id, 'Lina', { server: 'Draconiros' })
    expect((await summary(lin, `?profile=${second}`)).body).toMatchObject({
      waiting: { count: 2 },
    })
  })
})

describe('un personaje sin servidor', () => {
  const homeless = async () => {
    const lin = await almas.person('Lin', { listed: false })
    await db().update(memberProfile).set({ server: null }).where(eq(memberProfile.id, lin.profile))
    return lin
  }

  it('se le pide para buscar gente y para publicar; el resumen va vacío', async () => {
    const lin = await homeless()
    const from = `?profile=${lin.profile}`
    const asked = { status: 409, body: { error: 'server_required' } }
    expect(await people(lin, from)).toEqual(asked)
    expect(await person(lin, randomUUID(), from)).toEqual(asked)
    expect(await change(lin, { profileId: lin.profile, listed: true })).toEqual(asked)
    expect(await isListed(lin.profile)).toBe(false)
    expect(await summary(lin, from)).toEqual({
      status: 200,
      body: {
        server: null,
        offers: {},
        fits: 0,
        faces: [],
        waiting: { count: 0, faces: [] },
        kept: null,
      },
    })
  })
})

describe('PUT /api/intercambios/lista', () => {
  it('publica, se guarda unas cuantas y oculta, y responde cómo queda', async () => {
    const lin = await almas.person('Lin', { listed: false, souls: { 101: 4, 102: 2, 103: 1 } })
    const kiwi = await almas.person('Kiwi')
    const { profile: profileId } = lin
    const sees = () => names(kiwi, `?profile=${kiwi.profile}`)
    expect(await sees()).toEqual([])

    const soul = { monsterId: 101, count: 4, held: 0, promised: 0, offered: 3 }
    const other = { monsterId: 102, count: 2, held: 0, promised: 0, offered: 1 }
    const base = { profileId, server: 'Tal Kasha' }
    expect(await change(lin, { profileId, listed: true })).toEqual({
      status: 200,
      body: { ...base, listed: true, souls: [soul, other] },
    })
    expect(await sees()).toEqual(['Lin'])

    const held = await change(lin, { profileId, hold: { monsterId: 101, quantity: 2 } })
    expect(held.body).toEqual({
      ...base,
      listed: true,
      souls: [{ ...soul, held: 2, offered: 1 }, other],
    })
    await change(lin, { profileId, hold: { monsterId: 101, quantity: 3 } })
    expect(await holds(profileId)).toEqual([{ monsterId: 101, quantity: 3 }])
    await change(lin, { profileId, hold: { monsterId: 101, quantity: 0 } })
    expect(await holds(profileId)).toEqual([])

    expect((await change(lin, { profileId, listed: false })).body).toMatchObject({ listed: false })
    expect(await sees()).toEqual([])
    expect((await list(lin, `?profile=${profileId}`)).body).toEqual({
      ...base,
      listed: false,
      souls: [soul, other],
    })
  })

  it('repetirlo no cambia nada', async () => {
    const lin = await almas.person('Lin', { listed: false })
    const body = { profileId: lin.profile, listed: true }
    const answers = await Promise.all([change(lin, body), change(lin, body), change(lin, body)])
    expect(answers.map((one) => one.status)).toEqual([200, 200, 200])
    const off = { ...body, listed: false }
    expect([await change(lin, off), await change(lin, off)].map((one) => one.status)).toEqual([
      200, 200,
    ])
  })

  it('una cuenta gratis no publica, aunque lo pida sin la página', async () => {
    const lin = await almas.person('Lin', { premium: false, listed: false, souls: { 101: 3 } })
    const refused = { status: 403, body: { error: 'premium_required' } }
    expect(await change(lin, { profileId: lin.profile, listed: true })).toEqual(refused)
    expect(await isListed(lin.profile)).toBe(false)
  })

  it('con el Premium terminado se puede ocultar y guardar, pero no volver a publicar', async () => {
    const lin = await almas.person('Lin', { souls: { 101: 3 } })
    await db().delete(memberEntitlement).where(eq(memberEntitlement.memberId, lin.id))
    const { profile: profileId } = lin
    const hold = { monsterId: 101, quantity: 1 }
    expect(await change(lin, { profileId, listed: false, hold })).toMatchObject({ status: 200 })
    expect(await isListed(profileId)).toBe(false)
    expect((await change(lin, { profileId, listed: true })).status).toBe(403)
  })

  it('no toca el personaje de otra persona', async () => {
    const lin = await almas.person('Lin')
    const kiwi = await almas.person('Kiwi', { souls: { 101: 3 } })
    for (const body of [{ listed: false }, { hold: { monsterId: 101, quantity: 2 } }]) {
      expect(await change(lin, { profileId: kiwi.profile, ...body })).toEqual({
        status: 404,
        body: { error: 'not_found' },
      })
    }
    expect(await isListed(kiwi.profile)).toBe(true)
    expect(await holds(kiwi.profile)).toEqual([])
  })

  it('sin clase no se publica', async () => {
    const lin = await almas.person('Lin', { listed: false })
    await db().update(memberProfile).set({ breedId: null }).where(eq(memberProfile.id, lin.profile))
    expect(await change(lin, { profileId: lin.profile, listed: true })).toEqual({
      status: 409,
      body: { error: 'character_required' },
    })
  })

  it('quien está bloqueado por el panel no publica, tampoco mientras lo bloquean', async () => {
    const lin = await almas.person('Lin', { listed: false })
    const body = { profileId: lin.profile, listed: true }
    let pending: ReturnType<typeof change> | undefined
    await db().transaction(async (tx) => {
      await lockMemberComments(tx, lin.id)
      pending = change(lin, body)
      await new Promise((resolve) => setTimeout(resolve, 200))
      await tx.insert(memberCommentBlock).values({ memberId: lin.id })
    })
    expect(await pending).toEqual({ status: 403, body: { error: 'blocked' } })
    expect(await isListed(lin.profile)).toBe(false)
    // Ocultar lo suyo sí puede.
    expect((await change(lin, { ...body, listed: false })).status).toBe(200)
  })

  it.each([
    ['nada que cambiar', {}],
    ['un interruptor que no lo es', { listed: 'sí' }],
    ['un personaje que no es un id', { profileId: 'nada', listed: true }],
    ['un personaje que no es texto', { profileId: 7, listed: true }],
    ['guardarse menos de cero', { hold: { monsterId: 101, quantity: -1 } }],
    ['guardarse sin decir cuántas', { hold: { monsterId: 101 } }],
    ['un campo de más', { listed: true, memberId: 'otra' }],
  ])('no vale %s', async (_, body) => {
    const lin = await almas.person('Lin')
    expect((await change(lin, body)).status).toBe(400)
  })

  it('un alma que no es de la lista no se guarda', async () => {
    const lin = await almas.person('Lin')
    const hold = { monsterId: 999, quantity: 1 }
    expect(await change(lin, { profileId: lin.profile, hold })).toEqual({
      status: 404,
      body: { error: 'unknown_soul' },
    })
  })

  it('no acepta otro origen, ni más cambios de los que tocan', async () => {
    const lin = await almas.person('Lin')
    const body = { profileId: lin.profile, listed: false }
    const foreign = await request(lin, '/lista', body, 'https://otra.test')
    expect((await handleTradeListChange(foreign, deps())).status).toBe(403)
    expect(await isListed(lin.profile)).toBe(true)
    const tries = await Promise.all(
      Array.from({ length: TRADE_LIMITS.edit.max + 1 }, () => change(lin, body)),
    )
    expect(tries.filter((one) => one.status === 429)).toHaveLength(1)
  })

  it('no cambia el progreso', async () => {
    const lin = await almas.person('Lin', { listed: false, souls: { 101: 3 } })
    const read = () =>
      db().select().from(memberProgress).where(eq(memberProgress.profileId, lin.profile))
    const before = await read()
    const hold = { monsterId: 101, quantity: 1 }
    await change(lin, { profileId: lin.profile, listed: true, hold })
    expect(await read()).toEqual(before)
  })
})

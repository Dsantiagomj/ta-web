import { randomUUID } from 'node:crypto'

import { eq, inArray } from '@payloadcms/db-postgres/drizzle'
import { testUtils } from 'better-auth/plugins'
import type { Payload } from 'payload'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'

import { exportAccountData } from '@/lib/members/account-data'
import { createMemberAuth } from '@/lib/members/auth'
import { createProfile, ensureDefaultProfile } from '@/lib/members/profiles'
import {
  handleProgressGet,
  handleProgressPost,
  type ProgressDeps,
} from '@/lib/members/progress-http'
import { member, memberEntitlement, memberProgress } from '@/lib/members/schema'

import { startPayload } from './payload'

// Lo del planificador en la cuenta: el tipo `planner` de /api/progress contra un Postgres de verdad.
const ORIGIN = 'http://localhost:3000'
const ENV = {
  BETTER_AUTH_SECRET: 'secreto-de-pruebas-de-integracion-de-miembros-0123456789',
  BETTER_AUTH_URL: ORIGIN,
}
const NOW = 1_800_000_000_000
const DAY = 86_400_000

let payload: Payload
let auth: ReturnType<typeof newAuth>
const created: string[] = []
const newAuth = () => createMemberAuth(payload.db.drizzle, { env: ENV, plugins: [testUtils()] })

beforeAll(async () => {
  vi.stubEnv('MEMBERS_ENABLED', '1')
  payload = await startPayload()
  auth = newAuth()
})

afterAll(async () => {
  if (created.length > 0) {
    await payload.db.drizzle.delete(member).where(inArray(member.id, created))
  }
  await payload.destroy()
  vi.unstubAllEnvs()
})

async function newMember() {
  const { test } = await auth.$context
  const id = randomUUID()
  const email = `planificador-${id}@torrentearcano.test`
  await test.saveUser(test.createUser({ id, email, name: 'Aventurera' }))
  created.push(id)
  const main = await ensureDefaultProfile(id, payload.db.drizzle)
  return { id, email, main: main.id, headers: await test.getAuthHeaders({ userId: id }) }
}

const premium = (memberId: string, until: number) =>
  payload.db.drizzle.insert(memberEntitlement).values({
    memberId,
    source: 'manual',
    plan: 'premium',
    status: 'active',
    currentPeriodEnd: new Date(until),
  })

const deps = (now = NOW): ProgressDeps => ({
  auth,
  db: payload.db.drizzle,
  now: () => now,
  env: ENV,
})

const get = (headers: Headers, query = '') =>
  handleProgressGet(new Request(`${ORIGIN}/api/progress${query}`, { headers }), deps())

function post(headers: Headers, body: unknown, now = NOW) {
  const h = new Headers(headers)
  h.set('content-type', 'application/json')
  h.set('origin', ORIGIN)
  return handleProgressPost(
    new Request(`${ORIGIN}/api/progress`, {
      method: 'POST',
      headers: h,
      body: JSON.stringify(body),
    }),
    deps(now),
  )
}

const entry = (key: string, at: number, extra: { value?: unknown; removed?: boolean } = {}) => ({
  kind: 'planner',
  key,
  at,
  ...extra,
})
const rows = async (profile: string) =>
  (
    await payload.db.drizzle
      .select()
      .from(memberProgress)
      .where(eq(memberProgress.profileId, profile))
      .orderBy(memberProgress.key)
  ).map(({ kind, key, value, at, removed }) => ({ kind, key, value, at, removed }))

describe('lo del planificador en /api/progress', () => {
  it('guarda los elegidos, las mazmorras hechas y lo que se tiene, y el GET los devuelve', async () => {
    const me = await newMember()
    const long = `run:${Array.from({ length: 60 }, (_, i) => 10_000 + i).join('+')}@7`
    const entries = [
      entry('pick:dofus-ocre', 10),
      entry('run:12+34@56', 11, { value: true }),
      entry(long, 12),
      entry('dungeon:5-6', 13),
      entry('owned:77', 14, { value: { n: 5 } }),
      entry('owned:78', 15, { removed: true }),
    ]
    const response = await post(me.headers, { entries })
    expect(await response.json()).toMatchObject({ stored: 6, skipped: 0 })
    const { entries: read } = (await (await get(me.headers)).json()) as { entries: unknown[] }
    expect(read).toEqual([
      { ...entry('pick:dofus-ocre', 10), value: true, removed: false },
      { ...entry('run:12+34@56', 11), value: true, removed: false },
      { ...entry(long, 12), value: true, removed: false },
      { ...entry('dungeon:5-6', 13), value: true, removed: false },
      { ...entry('owned:77', 14), value: { n: 5 }, removed: false },
      { ...entry('owned:78', 15), value: {}, removed: true },
    ])
  })

  it.each([
    ['otra clase de clave', entry('otra:1', 1)],
    ['un Dofus sin slug', entry('pick:', 1)],
    ['un slug con espacios', entry('pick:dofus ocre', 1)],
    ['una cantidad sin número', entry('owned:77', 1)],
    ['una cantidad de cero', entry('owned:77', 1, { value: { n: 0 } })],
    ['una cantidad con algo más', entry('owned:77', 1, { value: { n: 1, texto: 'x' } })],
    ['un valor donde no va', entry('pick:ocre', 1, { value: { n: 2 } })],
    ['una clave demasiado larga', entry(`pick:${'a'.repeat(1000)}`, 1)],
  ])('no admite %s', async (_, bad) => {
    const me = await newMember()
    const response = await post(me.headers, { entries: [entry('pick:ocre', 1), bad] })
    expect(response.status).toBe(400)
    expect(await response.json()).toEqual({ error: 'invalid_entries', indexes: [1] })
    expect(await rows(me.main)).toEqual([])
  })

  it('dos navegadores se juntan, y lo que se quitó no vuelve con una copia más antigua', async () => {
    const me = await newMember()
    await post(me.headers, { entries: [entry('pick:ocre', 100), entry('pick:purpura', 100)] })
    await post(me.headers, { entries: [entry('pick:purpura', 200, { removed: true })] })
    // El otro navegador llega tarde, con lo suyo y con el que se quitó.
    await post(me.headers, { entries: [entry('pick:purpura', 100), entry('pick:turquesa', 50)] })
    expect((await rows(me.main)).map(({ key, removed }) => [key, removed])).toEqual([
      ['pick:ocre', false],
      ['pick:purpura', true],
      ['pick:turquesa', false],
    ])
  })

  it('a la misma hora queda la cantidad mayor, en cualquier orden', async () => {
    for (const [first, second] of [
      [9, 10],
      [10, 9],
    ]) {
      const me = await newMember()
      await post(me.headers, { entries: [entry('owned:7', 5, { value: { n: first } })] })
      await post(me.headers, { entries: [entry('owned:7', 5, { value: { n: second } })] })
      expect((await rows(me.main))[0]!.value).toEqual({ n: 10 })
    }
  })

  it('el GET con ?kind=planner trae solo lo suyo, y un tipo que no existe es un 400', async () => {
    const me = await newMember()
    await post(me.headers, {
      entries: [entry('pick:ocre', 10), { kind: 'soul', key: '1', at: 10 }],
    })
    const read = async (query: string) =>
      ((await (await get(me.headers, query)).json()) as { entries: { kind: string }[] }).entries
    expect((await read('?kind=planner')).map(({ kind }) => kind)).toEqual(['planner'])
    expect(await read(`?profile=${me.main}&kind=planner&since=10`)).toEqual([])
    expect(await read('')).toHaveLength(2)
    expect((await get(me.headers, '?kind=otro')).status).toBe(400)
  })

  it('con el Premium terminado, el primer personaje guarda y el segundo solo se lee, sin perder nada', async () => {
    const me = await newMember()
    await premium(me.id, NOW + DAY)
    const made = await createProfile(me.id, { name: 'Segundo' }, payload.db.drizzle, new Date(NOW))
    if (!made.ok) throw new Error('sin personaje')
    const second = made.profile.id
    await post(me.headers, { profile: second, entries: [entry('pick:ocre', 10)] })

    const later = NOW + 2 * DAY
    const refused = await post(
      me.headers,
      { profile: second, entries: [entry('pick:ocre', 20, { removed: true })] },
      later,
    )
    expect(refused.status).toBe(403)
    expect(await refused.json()).toEqual({ error: 'profile_read_only' })
    expect((await rows(second)).map(({ removed }) => removed)).toEqual([false])
    const first = await post(me.headers, { entries: [entry('pick:turquesa', 20)] }, later)
    expect(first.status).toBe(200)
  })

  it('sale en la descarga de los datos y se va con la cuenta', async () => {
    const me = await newMember()
    await post(me.headers, { entries: [entry('owned:7', 5, { value: { n: 3 } })] })
    const data = await exportAccountData(payload.db.drizzle, me.id, new Date(NOW))
    expect(JSON.stringify(data)).toContain('"kind":"planner","key":"owned:7","value":{"n":3}')
    await payload.db.drizzle.delete(member).where(eq(member.id, me.id))
    expect(await rows(me.main)).toEqual([])
  })
})

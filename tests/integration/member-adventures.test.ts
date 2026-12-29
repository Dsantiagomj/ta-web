import { randomUUID } from 'node:crypto'

import { eq, inArray } from '@payloadcms/db-postgres/drizzle'
import { testUtils } from 'better-auth/plugins'
import type { Payload } from 'payload'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'

import type { PosterProgressModel } from '@/lib/checklists/poster-progress'
import { handleAdventuresGet, readAdventures } from '@/lib/members/adventures'
import { createMemberAuth } from '@/lib/members/auth'
import { createProfile, ensureDefaultProfile } from '@/lib/members/profiles'
import { SHARED_LIMIT } from '@/lib/members/rate-limit'
import { member, memberEntitlement, memberProgress, memberRateLimit } from '@/lib/members/schema'

import { startPayload } from './payload'

// GET /api/cuenta/aventuras contra un Postgres de verdad, con sesiones reales. Lo que más importa:
// el paso exacto es de Premium, y nadie lee las aventuras de un personaje ajeno.
const SECRET = 'secreto-de-pruebas-de-integracion-de-miembros-0123456789'
const ORIGIN = 'http://localhost:3000'
const NOW = 1_800_000_000_000
const DAY = 86_400_000
const STEPS = [randomUUID(), randomUUID()]
const MODELS: PosterProgressModel[] = [
  {
    kind: 'steps',
    slug: 'checklist-de-prueba',
    id: 1,
    steps: STEPS.map((id, i) => [id, [[i + 1, 'mandatory']]]),
    weights: STEPS.map(() => [100, [100]]) as never,
    objectives: {},
    prereqs: {},
    anyOf: [],
    completedBy: [],
  },
]

let payload: Payload
let auth: ReturnType<typeof newAuth>
const created: string[] = []
const db = () => payload.db.drizzle

function newAuth() {
  return createMemberAuth(payload.db.drizzle, {
    env: { BETTER_AUTH_SECRET: SECRET, BETTER_AUTH_URL: ORIGIN },
    plugins: [testUtils()],
  })
}

/** Un miembro con el primer paso hecho en su personaje. */
async function newMember(plan: 'premium' | 'free' | 'lapsed') {
  const { test } = await auth.$context
  const id = randomUUID()
  const saved = await test.saveUser(
    test.createUser({ id, email: `aventuras-${id}@torrentearcano.test`, name: 'Aventurera' }),
  )
  created.push(saved.id)
  if (plan !== 'free') {
    await db()
      .insert(memberEntitlement)
      .values({
        memberId: saved.id,
        source: 'manual',
        plan: 'beta',
        status: 'active',
        currentPeriodEnd: new Date(plan === 'premium' ? NOW + DAY : NOW - DAY),
      })
  }
  const profile = await ensureDefaultProfile(saved.id, db())
  await stepDone(profile.id, STEPS[0]!)
  return {
    id: saved.id,
    profile: profile.id,
    headers: await test.getAuthHeaders({ userId: saved.id }),
  }
}

const stepDone = (profileId: string, key: string, removed = false) =>
  db()
    .insert(memberProgress)
    .values({
      profileId,
      kind: 'step',
      key,
      value: removed ? {} : { done: true },
      at: NOW - 1000,
      removed,
    })

const loadModels = vi.fn(async () => MODELS)
const get = (headers: Headers, query: string, env = {}) =>
  handleAdventuresGet(
    new Request(`${ORIGIN}/api/cuenta/aventuras${query}`, { headers }),
    loadModels,
    {
      auth,
      db: db(),
      now: () => NOW,
      env: {
        MEMBERS_ENABLED: '1',
        BETTER_AUTH_SECRET: SECRET,
        BETTER_AUTH_URL: ORIGIN,
        ...env,
      },
    },
  )

beforeAll(async () => {
  payload = await startPayload()
  auth = newAuth()
})
afterAll(async () => {
  await db().delete(member).where(inArray(member.id, created))
  await db()
    .delete(memberRateLimit)
    .where(
      inArray(
        memberRateLimit.key,
        created.map((id) => `progress:${id}`),
      ),
    )
  await payload.destroy()
})

describe('GET /api/cuenta/aventuras', () => {
  it('con Premium dice el porcentaje y el paso, sin guardarse en ninguna caché', async () => {
    const { headers, profile } = await newMember('premium')
    const response = await get(headers, `?profile=${profile}`)
    expect(response.status).toBe(200)
    expect(response.headers.get('cache-control')).toBe('private, no-store')
    expect(await response.json()).toEqual({
      adventures: [{ slug: 'checklist-de-prueba', pct: 50, step: 2 }],
    })
  })

  it.each(['free', 'lapsed'] as const)(
    'sin Premium (%s) el paso no sale del servidor',
    async (plan) => {
      const { headers, profile } = await newMember(plan)
      const text = await (await get(headers, `?profile=${profile}`)).text()
      expect(JSON.parse(text)).toEqual({ adventures: [{ slug: 'checklist-de-prueba', pct: 50 }] })
      expect(text).not.toContain('step')
    },
  )

  it('el personaje de otra cuenta y uno que no existe contestan lo mismo: 404', async () => {
    const [mine, other] = [await newMember('premium'), await newMember('premium')]
    for (const profile of [other.profile, randomUUID()]) {
      const response = await get(mine.headers, `?profile=${profile}`)
      expect(response.status).toBe(404)
      expect(await response.text()).not.toContain('checklist-de-prueba')
    }
  })

  it.each([
    ['sin personaje', ''],
    ['vacío', '?profile='],
    ['uno que no es un id', '?profile=lin'],
  ])('%s contesta 400', async (_name, query) => {
    const { headers } = await newMember('free')
    const response = await get(headers, query)
    expect(response.status).toBe(400)
    expect(await response.json()).toEqual({ error: 'invalid_profile' })
  })

  it('sin sesión, 401; con las cuentas apagadas, 404', async () => {
    const query = `?profile=${randomUUID()}`
    expect((await get(new Headers(), query)).status).toBe(401)
    expect((await get(new Headers(), query, { MEMBERS_ENABLED: '' })).status).toBe(404)
  })

  it('con el límite compartido agotado responde 429', async () => {
    const { headers, id, profile } = await newMember('premium')
    await db()
      .insert(memberRateLimit)
      .values({
        id: randomUUID(),
        key: `progress:${id}`,
        count: SHARED_LIMIT.max,
        lastRequest: NOW + 59_000,
      })
    expect((await get(headers, `?profile=${profile}`)).status).toBe(429)
  })
})

describe('readAdventures', () => {
  it('lee solo lo de ese personaje, y lo desmarcado no cuenta', async () => {
    const { id, profile } = await newMember('premium')
    const second = await createProfile(id, { name: 'Segunda' }, db())
    if (!second.ok) throw new Error('No creó el personaje')
    await stepDone(second.profile.id, STEPS[0]!, true)
    const read = (who: string) => readAdventures(db(), who, { premium: true }, loadModels)
    expect(await read(profile)).toHaveLength(1)
    expect(await read(second.profile.id)).toEqual([])
  })

  it('sin progreso no lee las checklists', async () => {
    const { profile } = await newMember('free')
    await db().delete(memberProgress).where(eq(memberProgress.profileId, profile))
    loadModels.mockClear()
    expect(await readAdventures(db(), profile, { premium: false }, loadModels)).toEqual([])
    expect(loadModels).not.toHaveBeenCalled()
  })
})

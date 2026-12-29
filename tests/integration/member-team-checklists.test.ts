import { randomUUID } from 'node:crypto'

import { eq, inArray } from '@payloadcms/db-postgres/drizzle'
import { testUtils } from 'better-auth/plugins'
import type { Payload } from 'payload'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest'

import type { PosterProgressModel } from '@/lib/checklists/poster-progress'
import type { ChecklistRoutes } from '@/lib/checklists/routes'
import { createMemberAuth } from '@/lib/members/auth'
import { createProfile, ensureDefaultProfile } from '@/lib/members/profiles'
import { member, memberEntitlement, memberProgress, memberRateLimit } from '@/lib/members/schema'
import { handleTeamChecklistsGet } from '@/lib/members/team-checklists'

import { startPayload } from './payload'

// GET /api/equipo/checklists contra un Postgres de verdad, con sesiones reales (plugin de pruebas de
// Better Auth): por dónde va cada personaje, solo los propios y solo con Premium.
const SECRET = 'secreto-de-pruebas-de-integracion-de-miembros-0123456789'
const ORIGIN = 'http://localhost:3000'
const NOW = 1_800_000_000_000

const models: PosterProgressModel[] = [
  {
    kind: 'steps',
    slug: 'checklist-silvestre',
    id: 2,
    steps: [
      ['a', [[10, 'mandatory']]],
      ['b', [[20, 'mandatory']]],
    ],
    weights: [
      [100, [100]],
      [100, [100]],
    ],
    objectives: {},
    prereqs: {},
    anyOf: [],
    completedBy: [],
  },
]
const routes: ChecklistRoutes = {
  'checklist-silvestre': {
    id: 2,
    kind: 'steps',
    size: 2,
    dofus: [],
    steps: [{ name: 'La llegada' }, { name: 'El regreso', zone: 'Frigost' }],
  },
}

let payload: Payload
let auth: ReturnType<typeof newAuth>
const created: string[] = []

function newAuth() {
  return createMemberAuth(payload.db.drizzle, {
    env: { BETTER_AUTH_SECRET: SECRET, BETTER_AUTH_URL: ORIGIN },
    plugins: [testUtils()],
  })
}

async function newMember(premium: boolean) {
  const { test } = await auth.$context
  const id = randomUUID()
  const saved = await test.saveUser(
    test.createUser({ id, email: `equipo-${id}@torrentearcano.test`, name: 'Aventurera' }),
  )
  created.push(saved.id)
  if (premium) {
    await payload.db.drizzle
      .insert(memberEntitlement)
      .values({ memberId: saved.id, source: 'manual', plan: 'beta', status: 'active' })
  }
  return { id: saved.id, headers: await test.getAuthHeaders({ userId: saved.id }) }
}

const get = (headers: Headers, ids: string[]) =>
  handleTeamChecklistsGet(
    new Request(`${ORIGIN}/api/equipo/checklists?p=${ids.join(',')}`, { headers }),
    { models: async () => models, routes: async () => routes },
    {
      auth,
      db: payload.db.drizzle,
      now: () => NOW,
      env: { BETTER_AUTH_SECRET: SECRET, BETTER_AUTH_URL: ORIGIN },
    },
  )

const previousFlag = process.env.MEMBERS_ENABLED

beforeAll(async () => {
  payload = await startPayload()
  auth = newAuth()
})
beforeEach(() => {
  process.env.MEMBERS_ENABLED = '1'
})
afterEach(() => {
  if (previousFlag === undefined) delete process.env.MEMBERS_ENABLED
  else process.env.MEMBERS_ENABLED = previousFlag
})
afterAll(async () => {
  if (created.length === 0) return
  await payload.db.drizzle.delete(member).where(inArray(member.id, created))
  for (const id of created) {
    await payload.db.drizzle
      .delete(memberRateLimit)
      .where(eq(memberRateLimit.key, `progress:${id}`))
  }
})

describe('GET /api/equipo/checklists', () => {
  it('sin sesión 401, sin Premium 403 y con ids que no valen 400', async () => {
    expect((await get(new Headers(), [randomUUID()])).status).toBe(401)
    const free = await newMember(false)
    const refused = await get(free.headers, [randomUUID()])
    expect(refused.status).toBe(403)
    expect(await refused.json()).toEqual({ error: 'premium_required' })
    const { headers } = await newMember(true)
    expect((await get(headers, ['uno'])).status).toBe(400)
  })

  it('por dónde va cada personaje propio; el de otra cuenta no sale', async () => {
    const db = payload.db.drizzle
    const mine = await newMember(true)
    const theirs = await newMember(true)
    const lin = await ensureDefaultProfile(mine.id, db)
    const second = await createProfile(mine.id, { name: 'Kiwi' }, db)
    if (!second.ok) throw new Error('No creó el personaje')
    const kiwi = second.profile
    const other = await ensureDefaultProfile(theirs.id, db)
    for (const profileId of [lin.id, other.id]) {
      await db.insert(memberProgress).values({
        profileId,
        kind: 'step',
        key: 'a',
        value: { done: true },
        at: NOW - 1000,
        removed: false,
      })
    }
    const response = await get(mine.headers, [kiwi.id, lin.id, other.id])
    expect(response.status).toBe(200)
    expect(response.headers.get('cache-control')).toBe('private, no-store')
    expect(await response.json()).toEqual({
      profiles: [
        { id: kiwi.id, checklists: [] },
        {
          id: lin.id,
          checklists: [
            {
              slug: 'checklist-silvestre',
              pct: 50,
              n: 2,
              name: 'El regreso',
              at: [expect.any(Number), expect.any(Number)],
            },
          ],
        },
      ],
    })
  })
})

import { randomUUID } from 'node:crypto'

import { eq, inArray } from '@payloadcms/db-postgres/drizzle'
import { testUtils } from 'better-auth/plugins'
import type { Payload } from 'payload'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest'

import { GET } from '@/app/(frontend)/api/equipo/route'
import { createMemberAuth } from '@/lib/members/auth'
import { createProfile, ensureDefaultProfile } from '@/lib/members/profiles'
import { SHARED_LIMIT } from '@/lib/members/rate-limit'
import type { ProgressDeps } from '@/lib/members/progress-http'
import { member, memberEntitlement, memberProgress, memberRateLimit } from '@/lib/members/schema'
import { handleTeamGet } from '@/lib/members/team-http'

import { startPayload } from './payload'

// PREM-9. GET /api/equipo contra un Postgres de verdad, con sesiones reales (plugin de pruebas
// de Better Auth); el manejador recibe la base y la sesión que se prueban.
const SECRET = 'secreto-de-pruebas-de-integracion-de-miembros-0123456789'
const ORIGIN = 'http://localhost:3000'
const NOW = 1_800_000_000_000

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
  const headers = await test.getAuthHeaders({ userId: saved.id })
  return { id: saved.id, headers }
}

const deps = (): ProgressDeps => ({
  auth,
  db: payload.db.drizzle,
  now: () => NOW,
  env: { BETTER_AUTH_SECRET: SECRET, BETTER_AUTH_URL: ORIGIN },
})

const get = (headers: Headers, query = '?q=1,2,3') =>
  handleTeamGet(new Request(`${ORIGIN}/api/equipo${query}`, { headers }), deps())

const quest = (profileId: string, key: string, value: unknown, removed = false, at = NOW - 1000) =>
  payload.db.drizzle.insert(memberProgress).values({
    profileId,
    kind: 'quest',
    key,
    value,
    at,
    removed,
  })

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

describe('GET /api/equipo', () => {
  it('sin sesión responde 401 sin caché', async () => {
    const response = await get(new Headers())
    expect(response.status).toBe(401)
    expect(response.headers.get('cache-control')).toBe('private, no-store')
  })

  it('sin Premium responde 403 premium_required', async () => {
    const { headers } = await newMember(false)
    const response = await get(headers)
    expect(response.status).toBe(403)
    expect(await response.json()).toEqual({ error: 'premium_required' })
    expect(response.headers.get('cache-control')).toBe('private, no-store')
  })

  it.each([
    ['sin q', ''],
    ['q vacío', '?q='],
    ['q con un id que no es número', '?q=1,abc'],
    ['q con un hueco', '?q=1,,2'],
    ['más de 200 ids', `?q=${Array.from({ length: 201 }, (_, i) => i + 1).join(',')}`],
  ])('con parámetros malos (%s) responde 400 bad_request', async (_name, query) => {
    const { headers } = await newMember(true)
    const response = await get(headers, query)
    expect(response.status).toBe(400)
    expect(await response.json()).toEqual({ error: 'bad_request' })
    expect(response.headers.get('cache-control')).toBe('private, no-store')
  })

  it('las guardas van antes que los parámetros: sin Premium con q malo es 403, sin sesión 401', async () => {
    const free = await newMember(false)
    expect((await get(free.headers, '?q=abc')).status).toBe(403)
    expect((await get(new Headers(), '?q=abc')).status).toBe(401)
  })

  it('q repetido se cuenta una vez, 200 ids pasan y un q enorme no llega a la base', async () => {
    const { id, headers } = await newMember(true)
    const profile = await ensureDefaultProfile(id, payload.db.drizzle)
    await quest(profile.id, '1', { o: 'done' })
    expect(await (await get(headers, '?q=1,1')).json()).toEqual({
      profiles: [{ id: profile.id, done: ['1'] }],
    })
    const ids = (n: number) => Array.from({ length: n }, (_, i) => i + 1).join(',')
    expect((await get(headers, `?q=${ids(200)}`)).status).toBe(200)
    expect((await get(headers, `?q=${'1'.repeat(100_000)}`)).status).toBe(400)
  })

  it('devuelve cada personaje con sus misiones hechas: no las borradas ni las a medias', async () => {
    const { id, headers } = await newMember(true)
    const first = await ensureDefaultProfile(id, payload.db.drizzle)
    const second = await createProfile(id, { name: 'Segunda' }, payload.db.drizzle)
    const third = await createProfile(id, { name: 'Tercera' }, payload.db.drizzle)
    if (!second.ok || !third.ok) throw new Error('No creó los personajes')
    await quest(first.id, '1', { o: 'done', at: NOW - 1000 })
    await quest(first.id, '2', { o: 'done' }, true) // tombstone
    await quest(first.id, '3', { o: 2 }) // a medias
    await quest(second.profile.id, '2', { o: 'done' })
    await quest(second.profile.id, '3', { o: 'done' })
    await quest(second.profile.id, '99', { o: 'done' }) // no pedida
    // Lo de cuando no tenía Premium, con su checklist delante (apart.ts).
    await quest(third.profile.id, '7:2', { o: 'done' })
    await quest(third.profile.id, '8:2', { o: 'done' })
    await quest(third.profile.id, '2:99', { o: 'done' }) // no pedida

    const response = await get(headers)
    expect(response.status).toBe(200)
    expect(response.headers.get('cache-control')).toBe('private, no-store')
    expect(await response.json()).toEqual({
      profiles: [
        { id: first.id, done: ['1'], kept: { '3': { o: 2 } } },
        { id: second.profile.id, done: ['2', '3'] },
        { id: third.profile.id, done: ['2'] },
      ],
    })
  })

  it('una desmarcada después no vuelve a salir hecha por lo que guardó aparte una checklist', async () => {
    const { id, headers } = await newMember(true)
    const profile = await ensureDefaultProfile(id, payload.db.drizzle)
    await quest(profile.id, '7:1', { o: 'done', by: { c: 7, s: 'a' } }, false, NOW - 5000)
    await quest(profile.id, '1', { o: 'done' }, true, NOW - 1000)
    // Hecha otra vez después de quitarla: vale.
    await quest(profile.id, '2', { o: 'done' }, true, NOW - 5000)
    await quest(profile.id, '7:2', { o: 'done', by: { c: 7, s: 'a' } }, false, NOW - 1000)
    // La compartida que quitó la checklist que la marcó.
    await quest(profile.id, '3', { o: 'done', by: { c: 7, s: 'a' } }, false, NOW - 5000)
    await quest(profile.id, '7:3', { o: 'done' }, true, NOW - 1000)
    expect(await (await get(headers)).json()).toEqual({
      profiles: [
        { id: profile.id, done: ['2'], kept: { '2': { o: 'done', by: { c: 7, s: 'a' } } } },
      ],
    })
  })

  it('nunca incluye el progreso de otro miembro', async () => {
    const mine = await newMember(true)
    const other = await newMember(true)
    const myProfile = await ensureDefaultProfile(mine.id, payload.db.drizzle)
    const otherProfile = await ensureDefaultProfile(other.id, payload.db.drizzle)
    await quest(otherProfile.id, '1', { o: 'done' })

    const body = (await (await get(mine.headers)).json()) as {
      profiles: { id: string; done: string[] }[]
    }
    expect(body.profiles).toEqual([{ id: myProfile.id, done: [] }])
  })

  it('con el límite compartido agotado responde 429 con Retry-After', async () => {
    const { headers, id } = await newMember(true)
    await payload.db.drizzle.insert(memberRateLimit).values({
      id: randomUUID(),
      key: `progress:${id}`,
      count: SHARED_LIMIT.max,
      lastRequest: NOW + 59_000,
    })
    const response = await get(headers)
    expect(response.status).toBe(429)
    expect(response.headers.get('cache-control')).toBe('private, no-store')
    expect(Number(response.headers.get('retry-after'))).toBeGreaterThan(0)
  })
})

describe('la ruta', () => {
  it('sin MEMBERS_ENABLED responde 404 sin caché', async () => {
    delete process.env.MEMBERS_ENABLED
    const response = await GET(new Request(`${ORIGIN}/api/equipo?q=1`))
    expect(response.status).toBe(404)
    expect(response.headers.get('cache-control')).toBe('private, no-store')
  })
})

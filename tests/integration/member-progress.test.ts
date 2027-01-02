import { randomUUID } from 'node:crypto'

import { count, eq, inArray, like, sql } from '@payloadcms/db-postgres/drizzle'
import { testUtils } from 'better-auth/plugins'
import type { Payload } from 'payload'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'

import { GET, POST } from '@/app/(frontend)/api/progress/route'
import { mergeProgress } from '@/lib/checklists/progress/merge'
import { emptyProgress, type Progress } from '@/lib/checklists/progress/store'
import { createMemberAuth } from '@/lib/members/auth'
import { createProfile, ensureDefaultProfile } from '@/lib/members/profiles'
import {
  handleProgressGet,
  handleProgressPost,
  type ProgressDeps,
} from '@/lib/members/progress-http'
import { MAX_BODY_BYTES, MAX_ENTRIES, MAX_ROWS_PER_PROFILE } from '@/lib/members/progress'
import { SHARED_LIMIT, SHARED_READS } from '@/lib/members/rate-limit'
import {
  member,
  memberEntitlement,
  memberProfile,
  memberProgress,
  memberRateLimit,
} from '@/lib/members/schema'

import { startPayload } from './payload'

// PROG-4. GET y POST /api/progress contra un Postgres de verdad. Sesiones reales (plugin de
// pruebas de Better Auth); los manejadores reciben la base y la sesión que se prueban.
const SECRET = 'secreto-de-pruebas-de-integracion-de-miembros-0123456789'
const ORIGIN = 'http://localhost:3000'
const NOW = 1_800_000_000_000
const STEP = randomUUID()

let payload: Payload
let auth: ReturnType<typeof newAuth>
const created: string[] = []

function newAuth() {
  return createMemberAuth(payload.db.drizzle, {
    env: { BETTER_AUTH_SECRET: SECRET, BETTER_AUTH_URL: ORIGIN },
    plugins: [testUtils()],
  })
}

async function newMember() {
  const { test } = await auth.$context
  const id = randomUUID()
  const saved = await test.saveUser(
    test.createUser({ id, email: `progreso-${id}@torrentearcano.test`, name: 'Aventurera' }),
  )
  created.push(saved.id)
  const headers = await test.getAuthHeaders({ userId: saved.id })
  return { id: saved.id, headers }
}

const deps = (): ProgressDeps => ({
  auth,
  db: payload.db.drizzle,
  now: () => NOW,
  env: { BETTER_AUTH_SECRET: SECRET, BETTER_AUTH_URL: ORIGIN },
})

function get(headers: Headers, query = '') {
  return handleProgressGet(new Request(`${ORIGIN}/api/progress${query}`, { headers }), deps())
}

type Body = string | Record<string, unknown>
function post(
  headers: Headers | undefined,
  body: Body,
  extra: Record<string, string | null> = {},
  depsOverride: Partial<ProgressDeps> = {},
) {
  const h = new Headers(headers)
  h.set('content-type', 'application/json')
  h.set('origin', ORIGIN)
  for (const [name, value] of Object.entries(extra)) {
    if (value === null) h.delete(name)
    else h.set(name, value)
  }
  return handleProgressPost(
    new Request(`${ORIGIN}/api/progress`, {
      method: 'POST',
      headers: h,
      body: typeof body === 'string' ? body : JSON.stringify(body),
    }),
    { ...deps(), ...depsOverride },
  )
}

const soul = (key: string, at: number, removed = false) => ({
  kind: 'soul',
  key,
  at,
  ...(removed && { removed }),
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
  if (created.length > 0) {
    await payload.db.drizzle.delete(member).where(inArray(member.id, created))
    for (const id of created) {
      await payload.db.drizzle
        .delete(memberRateLimit)
        .where(eq(memberRateLimit.key, `progress:${id}`))
    }
  }
})

describe('ensureDefaultProfile', () => {
  it('crea el perfil por defecto de un miembro que no lo tiene, y repetirlo no crea otro', async () => {
    const { id } = await newMember()
    await payload.db.drizzle.delete(memberProfile).where(eq(memberProfile.memberId, id))

    const first = await ensureDefaultProfile(id, payload.db.drizzle)
    const again = await ensureDefaultProfile(id, payload.db.drizzle)

    expect(first).toMatchObject({ memberId: id, isDefault: true, name: 'Principal' })
    expect(again.id).toBe(first.id)
    const rows = await payload.db.drizzle
      .select()
      .from(memberProfile)
      .where(eq(memberProfile.memberId, id))
    expect(rows).toHaveLength(1)
  })

  it('con muchas llamadas a la vez deja un solo perfil', async () => {
    const { id } = await newMember()
    await payload.db.drizzle.delete(memberProfile).where(eq(memberProfile.memberId, id))

    const profiles = await Promise.all(
      Array.from({ length: 8 }, () => ensureDefaultProfile(id, payload.db.drizzle)),
    )

    expect(new Set(profiles.map((profile) => profile.id)).size).toBe(1)
  })
})

describe('GET /api/progress', () => {
  it('sin sesión responde 401', async () => {
    const response = await get(new Headers())
    expect(response.status).toBe(401)
    expect(response.headers.get('cache-control')).toBe('private, no-store')
  })

  it('devuelve lo del perfil por defecto, la hora del servidor y nada de otro miembro', async () => {
    const { headers, id } = await newMember()
    const other = await newMember()
    expect((await post(headers, { entries: [soul('1', 10), soul('2', 20)] })).status).toBe(200)
    expect((await post(other.headers, { entries: [soul('9', 30)] })).status).toBe(200)

    const response = await get(headers)
    expect(response.status).toBe(200)
    expect(response.headers.get('cache-control')).toBe('private, no-store')
    const body = await response.json()
    const profile = await ensureDefaultProfile(id, payload.db.drizzle)
    expect(body.profile).toBe(profile.id)
    expect(body.now).toBe(NOW)
    expect(body.entries).toEqual([
      { kind: 'soul', key: '1', value: true, at: 10, removed: false },
      { kind: 'soul', key: '2', value: true, at: 20, removed: false },
    ])
  })

  it('crea el perfil por defecto si el miembro no lo tiene', async () => {
    const { headers, id } = await newMember()
    await payload.db.drizzle.delete(memberProfile).where(eq(memberProfile.memberId, id))

    const response = await get(headers)

    expect(response.status).toBe(200)
    const rows = await payload.db.drizzle
      .select()
      .from(memberProfile)
      .where(eq(memberProfile.memberId, id))
    expect(rows).toHaveLength(1)
  })

  it('filtra por since (solo lo posterior) y lo borrado también llega', async () => {
    const { headers } = await newMember()
    await post(headers, { entries: [soul('1', 10), soul('2', 20), soul('3', 30)] })
    await post(headers, { entries: [soul('2', 40, true)] })

    const body = await (await get(headers, '?since=20')).json()

    expect(body.entries.map((e: { key: string }) => e.key)).toEqual(['3', '2'])
    expect(body.entries[1]).toMatchObject({ key: '2', at: 40, removed: true })
    const all = await (await get(headers, '?since=0')).json()
    expect(all.entries).toHaveLength(3)
  })

  it.each(['-1', '1.5', 'abc', '', '99999999999999999999'])('since=%s es un 400', async (since) => {
    const { headers } = await newMember()
    expect((await get(headers, `?since=${since}`)).status).toBe(400)
  })

  it('un perfil de otro miembro o desconocido es un 404 igual', async () => {
    const mine = await newMember()
    const theirs = await newMember()
    const theirProfile = await ensureDefaultProfile(theirs.id, payload.db.drizzle)

    const foreign = await get(mine.headers, `?profile=${theirProfile.id}`)
    const unknown = await get(mine.headers, `?profile=${randomUUID()}`)

    expect(foreign.status).toBe(404)
    expect(unknown.status).toBe(404)
    expect(await foreign.text()).toBe(await unknown.text())
    expect(foreign.headers.get('cache-control')).toBe('private, no-store')
  })

  it('un perfil mal escrito es un 400', async () => {
    const { headers } = await newMember()
    expect((await get(headers, '?profile=no-es-uuid')).status).toBe(400)
  })

  it('con el perfil propio nombrado lo lee', async () => {
    const { headers, id } = await newMember()
    await post(headers, { entries: [soul('7', 5)] })
    const profile = await ensureDefaultProfile(id, payload.db.drizzle)

    const body = await (await get(headers, `?profile=${profile.id}`)).json()

    expect(body.entries).toHaveLength(1)
  })
})

describe('POST /api/progress', () => {
  it('sin sesión responde 401 y no escribe', async () => {
    const response = await post(undefined, { entries: [soul('1', 1)] })
    expect(response.status).toBe(401)
    expect(response.headers.get('cache-control')).toBe('private, no-store')
  })

  it('guarda una entrada de cada tipo con su forma', async () => {
    const { headers, id } = await newMember()
    const response = await post(headers, {
      entries: [
        { kind: 'quest', key: '100', at: 1, value: { o: 'done', by: { c: 3, s: STEP }, extra: 1 } },
        { kind: 'step', key: STEP, at: 2, value: { done: true } },
        { kind: 'prereq', key: '3:llave', at: 3 },
        { kind: 'owned', key: '55', at: 4 },
        soul('8', 5),
      ],
    })

    expect(response.status).toBe(200)
    expect(await response.json()).toEqual({ stored: 5, skipped: 0, now: NOW })
    const profile = await ensureDefaultProfile(id, payload.db.drizzle)
    const rows = await payload.db.drizzle
      .select()
      .from(memberProgress)
      .where(eq(memberProgress.profileId, profile.id))
    expect(rows).toHaveLength(5)
    expect(rows.find((row) => row.kind === 'quest')?.value).toEqual({
      o: 'done',
      by: { c: 3, s: STEP },
    })
  })

  it('una escritura más vieja nunca pisa a una más nueva', async () => {
    const { headers } = await newMember()
    await post(headers, { entries: [soul('1', 100)] })

    const older = await post(headers, { entries: [soul('1', 50, true)] })
    const newer = await post(headers, { entries: [soul('1', 200, true)] })

    expect(await older.json()).toMatchObject({ stored: 0, skipped: 1 })
    expect(await newer.json()).toMatchObject({ stored: 1, skipped: 0 })
    const body = await (await get(headers)).json()
    expect(body.entries).toEqual([{ kind: 'soul', key: '1', value: {}, at: 200, removed: true }])
  })

  it('en un empate gana lo marcado sobre el borrado, en cualquier orden', async () => {
    const a = await newMember()
    const b = await newMember()
    await post(a.headers, { entries: [soul('1', 10, true)] })
    await post(a.headers, { entries: [soul('1', 10)] })
    await post(b.headers, { entries: [soul('1', 10)] })
    await post(b.headers, { entries: [soul('1', 10, true)] })

    for (const who of [a, b]) {
      const body = await (await get(who.headers)).json()
      expect(body.entries[0]).toMatchObject({ key: '1', removed: false })
    }
  })

  it('en un empate entre dos marcadas gana la de texto mayor, en cualquier orden', async () => {
    const a = await newMember()
    const b = await newMember()
    const quest = (o: number | 'done') => ({ kind: 'quest', key: '5', at: 10, value: { o } })
    await post(a.headers, { entries: [quest(1)] })
    await post(a.headers, { entries: [quest(2)] })
    await post(b.headers, { entries: [quest(2)] })
    const same = await post(b.headers, { entries: [quest(1)] })

    expect(await same.json()).toMatchObject({ stored: 0, skipped: 1 })
    for (const who of [a, b]) {
      const body = await (await get(who.headers)).json()
      expect(body.entries[0].value).toEqual({ o: 2 })
    }
  })

  it('en un empate entre dos valores de paso gana lo que gana mergeProgress, en cualquier orden', async () => {
    const plain: { done: boolean; auto?: true } = { done: false }
    const auto: { done: boolean; auto?: true } = { done: true, auto: true }
    const asProgress = (value: typeof plain): Progress => ({
      ...emptyProgress(),
      steps: { [STEP]: { ...value, at: 10 } },
    })
    const expected = mergeProgress(asProgress(plain), asProgress(auto)).steps[STEP]
    const step = (value: object) => ({ kind: 'step', key: STEP, at: 10, value })

    for (const order of [
      [plain, auto],
      [auto, plain],
    ]) {
      const { headers } = await newMember()
      for (const value of order) await post(headers, { entries: [step(value)] })
      const entry = (await (await get(headers)).json()).entries[0]
      expect({ ...entry.value, at: entry.at }).toEqual(expected)
    }
  })

  it('en un empate un borrado nunca pisa a lo marcado de un paso', async () => {
    const { headers } = await newMember()
    await post(headers, { entries: [{ kind: 'step', key: STEP, at: 10, value: { done: true } }] })

    const response = await post(headers, {
      entries: [{ kind: 'step', key: STEP, at: 10, removed: true }],
    })

    expect(await response.json()).toMatchObject({ stored: 0, skipped: 1 })
    expect((await (await get(headers)).json()).entries[0]).toMatchObject({ removed: false })
  })

  it('repetir lo mismo no cambia nada', async () => {
    const { headers } = await newMember()
    await post(headers, { entries: [soul('1', 10)] })

    const again = await post(headers, { entries: [soul('1', 10)] })

    expect(await again.json()).toMatchObject({ stored: 0, skipped: 1 })
  })

  it('dos veces la misma clave en una petición deja la más reciente', async () => {
    const { headers } = await newMember()

    const response = await post(headers, { entries: [soul('1', 30), soul('1', 20, true)] })

    expect(await response.json()).toMatchObject({ stored: 1, skipped: 1 })
    expect((await (await get(headers)).json()).entries[0]).toMatchObject({ at: 30, removed: false })
  })

  it('trae a ahora una hora de más de cinco minutos en el futuro', async () => {
    const { headers } = await newMember()
    await post(headers, { entries: [soul('1', NOW + 10 * 60_000), soul('2', NOW + 4 * 60_000)] })

    const body = await (await get(headers)).json()

    expect(body.entries.map((e: { at: number }) => e.at).sort()).toEqual([NOW, NOW + 4 * 60_000])
  })

  it('con un perfil ajeno o desconocido responde 404 y no escribe', async () => {
    const mine = await newMember()
    const theirs = await newMember()
    const theirProfile = await ensureDefaultProfile(theirs.id, payload.db.drizzle)

    const foreign = await post(mine.headers, { profile: theirProfile.id, entries: [soul('1', 1)] })
    const unknown = await post(mine.headers, { profile: randomUUID(), entries: [soul('1', 1)] })

    expect(foreign.status).toBe(404)
    expect(unknown.status).toBe(404)
    expect((await (await get(theirs.headers)).json()).entries).toEqual([])
  })

  it('una entrada con clave inválida es un 400 que no guarda nada ni cuenta su contenido', async () => {
    const { headers } = await newMember()

    const response = await post(headers, {
      entries: [soul('1', 1), { kind: 'quest', key: 'secreto-xyz', at: 1, value: { o: 'done' } }],
    })

    expect(response.status).toBe(400)
    const text = await response.text()
    expect(JSON.parse(text)).toEqual({ error: 'invalid_entries', indexes: [1] })
    expect(text).not.toContain('secreto-xyz')
    expect((await (await get(headers)).json()).entries).toEqual([])
  })

  it.each([
    ['no es JSON', 'no json'],
    ['no es un objeto', '[]'],
    ['entries falta', '{}'],
    ['profile no es un UUID', JSON.stringify({ profile: 'x', entries: [] })],
  ])('un cuerpo que %s es un 400', async (_name, body) => {
    const { headers } = await newMember()
    expect((await post(headers, body)).status).toBe(400)
  })

  it('admite exactamente 500 entradas y rechaza 501 con 413', async () => {
    const { headers } = await newMember()
    const entries = (n: number) => Array.from({ length: n }, (_, i) => soul(String(i), 1))

    const ok = await post(headers, { entries: entries(MAX_ENTRIES) })
    const over = await post(headers, { entries: entries(MAX_ENTRIES + 1) })

    expect(await ok.json()).toMatchObject({ stored: MAX_ENTRIES })
    expect(over.status).toBe(413)
  })

  it('admite un cuerpo de exactamente 64 KB y rechaza uno más con 413', async () => {
    const { headers } = await newMember()
    const base = JSON.stringify({ entries: [soul('1', 1)] })
    const exact = base + ' '.repeat(MAX_BODY_BYTES - Buffer.byteLength(base))
    const over = exact + ' '

    expect((await post(headers, exact)).status).toBe(200)
    const tooBig = await post(headers, over)
    expect(tooBig.status).toBe(413)
    expect(tooBig.headers.get('cache-control')).toBe('private, no-store')
  })

  it('rechaza por content-length sin leer el cuerpo, y por el tamaño real si miente', async () => {
    const { headers } = await newMember()
    const declared = await post(
      headers,
      { entries: [] },
      { 'content-length': String(MAX_BODY_BYTES + 1) },
    )
    expect(declared.status).toBe(413)

    const lying = await post(
      headers,
      JSON.stringify({ entries: [], pad: 'x'.repeat(MAX_BODY_BYTES) }),
      { 'content-length': '10' },
    )
    expect(lying.status).toBe(413)
  })

  it('pide application/json', async () => {
    const { headers } = await newMember()
    const response = await post(headers, { entries: [] }, { 'content-type': 'text/plain' })
    expect(response.status).toBe(415)
  })

  it('sin Origin o con uno ajeno responde 403 y no escribe', async () => {
    const { headers } = await newMember()

    const missing = await post(headers, { entries: [soul('1', 1)] }, { origin: null })
    const foreign = await post(
      headers,
      { entries: [soul('1', 1)] },
      { origin: 'https://malo.example' },
    )
    const sameHostOtherPort = await post(
      headers,
      { entries: [soul('1', 1)] },
      { origin: 'http://localhost:3001' },
    )
    const own = await post(headers, { entries: [soul('1', 1)] })

    for (const response of [missing, foreign, sameHostOtherPort]) {
      expect(response.status).toBe(403)
      expect(response.headers.get('cache-control')).toBe('private, no-store')
    }
    expect(own.status).toBe(200)
  })

  it('sin BETTER_AUTH_URL ni NEXT_PUBLIC_SITE_URL compara con el origen de la petición', async () => {
    const { headers } = await newMember()
    const env = { BETTER_AUTH_SECRET: SECRET }

    const own = await post(headers, { entries: [soul('1', 1)] }, {}, { env })
    const foreign = await post(
      headers,
      { entries: [soul('1', 1)] },
      { origin: 'https://x.example' },
      { env },
    )

    expect(own.status).toBe(200)
    expect(foreign.status).toBe(403)
  })

  it('con el límite agotado responde 429 con Retry-After, y la ventana siguiente vuelve a abrir', async () => {
    const { headers, id } = await newMember()
    await payload.db.drizzle.insert(memberRateLimit).values({
      id: randomUUID(),
      key: `progress:${id}`,
      count: SHARED_LIMIT.max,
      lastRequest: NOW + 59_000,
    })

    const blocked = await post(headers, { entries: [soul('1', 1)] })
    expect(blocked.status).toBe(429)
    expect(blocked.headers.get('cache-control')).toBe('private, no-store')
    expect(Number(blocked.headers.get('retry-after'))).toBeGreaterThan(0)
    // Las lecturas se cuentan aparte: quien gastó sus escrituras sigue viendo su progreso.
    expect((await get(headers)).status).toBe(200)

    const later = { now: () => NOW + 61_000 }
    const reopened = await post(headers, { entries: [soul('1', 1)] }, {}, later)
    expect(reopened.status).toBe(200)
  })

  it('con las lecturas agotadas responde 429 con Retry-After, sigue guardando y no escribe contadores de lectura', async () => {
    const { headers, id } = await newMember()
    for (let n = 0; n < SHARED_READS.max; n += 1) expect((await get(headers)).status).toBe(200)
    const blocked = await get(headers)
    expect(blocked.status).toBe(429)
    expect(blocked.headers.get('cache-control')).toBe('private, no-store')
    expect(blocked.headers.get('retry-after')).toBe('60')
    const counters = () =>
      payload.db.drizzle
        .select({ key: memberRateLimit.key, count: memberRateLimit.count })
        .from(memberRateLimit)
        .where(like(memberRateLimit.key, `%:${id}`))
    expect(await counters()).toEqual([])

    expect((await post(headers, { entries: [soul('1', 1)] })).status).toBe(200)
    expect(await counters()).toEqual([{ key: `progress:${id}`, count: 1 }])
  })
})

describe('las rutas', () => {
  it('sin MEMBERS_ENABLED responden 404 sin caché', async () => {
    delete process.env.MEMBERS_ENABLED
    const request = (method: string) =>
      new Request(`${ORIGIN}/api/progress`, { method, headers: { origin: ORIGIN } })

    for (const response of [await GET(request('GET')), await POST(request('POST'))]) {
      expect(response.status).toBe(404)
      expect(response.headers.get('cache-control')).toBe('private, no-store')
    }
  })

  it('encendidas y sin sesión responden 401', async () => {
    const response = await GET(new Request(`${ORIGIN}/api/progress`))
    expect(response.status).toBe(401)
    expect(response.headers.get('cache-control')).toBe('private, no-store')
  })
})

describe('un error de la base', () => {
  it('es un 500 sin caché y llega a Sentry', async () => {
    vi.resetModules()
    const captureException = vi.fn()
    vi.doMock('@sentry/nextjs', () => ({ captureException }))
    const { handleProgressGet: fresh } = await import('@/lib/members/progress-http')
    const { headers } = await newMember()
    const broken = {
      ...payload.db.drizzle,
      select: () => {
        throw new Error('base caída')
      },
    }

    const response = await fresh(new Request(`${ORIGIN}/api/progress`, { headers }), {
      ...deps(),
      db: broken as never,
    })

    expect(response.status).toBe(500)
    expect(response.headers.get('cache-control')).toBe('private, no-store')
    expect(captureException).toHaveBeenCalledTimes(1)
    vi.doUnmock('@sentry/nextjs')
  })
})

// S3: un perfil no pasa de `MAX_ROWS_PER_PROFILE` filas (las marcas de borrado cuentan: son filas).
// Sin tope, una cuenta verificada metía unas 60 000 filas por minuto (500 por petición, 120
// peticiones por minuto). Las filas de relleno se insertan por SQL; el límite es el real.
describe('tope de filas por perfil (S3)', () => {
  async function filledProfile(rows: number) {
    const { headers, id } = await newMember()
    const profile = await ensureDefaultProfile(id, payload.db.drizzle)
    await payload.db.drizzle.execute(sql`
      INSERT INTO member_progress (profile_id, kind, key, value, at, removed)
      SELECT ${profile.id}::uuid, 'soul', g::text, 'true'::jsonb, 1, false
      FROM generate_series(1, ${rows}) g`)
    return { headers, profileId: profile.id }
  }
  const rowsOf = async (profileId: string) =>
    (
      await payload.db.drizzle
        .select({ n: count() })
        .from(memberProgress)
        .where(eq(memberProgress.profileId, profileId))
    )[0]!.n
  const souls = (from: number, n: number, at = 5) =>
    Array.from({ length: n }, (_, i) => soul(String(from + i), at))

  it('hasta el tope se guarda igual, y la fila que lo pasa da 413 profile_full sin guardar nada nuevo', async () => {
    const { headers, profileId } = await filledProfile(MAX_ROWS_PER_PROFILE - 2)
    const base = MAX_ROWS_PER_PROFILE * 2

    // Llegar justo al tope es válido.
    const fills = await post(headers, { entries: souls(base, 2) })
    expect(fills.status).toBe(200)
    expect(await fills.json()).toMatchObject({ stored: 2, skipped: 0 })
    expect(await rowsOf(profileId)).toBe(MAX_ROWS_PER_PROFILE)

    const over = await post(headers, { entries: souls(base + 10, 1) })
    expect(over.status).toBe(413)
    expect(over.headers.get('cache-control')).toBe('private, no-store')
    expect(await over.json()).toMatchObject({ error: 'profile_full', limit: MAX_ROWS_PER_PROFILE })
    expect(await rowsOf(profileId)).toBe(MAX_ROWS_PER_PROFILE)
  })

  it('un envío que pasaría el tope no guarda ninguna fila nueva, ni siquiera las que caben', async () => {
    const { headers, profileId } = await filledProfile(MAX_ROWS_PER_PROFILE - 2)

    const response = await post(headers, { entries: souls(MAX_ROWS_PER_PROFILE * 2, 3) })

    expect(response.status).toBe(413)
    expect(await rowsOf(profileId)).toBe(MAX_ROWS_PER_PROFILE - 2)
  })

  it('con el perfil lleno, actualizar y borrar claves que ya existen sigue funcionando', async () => {
    const { headers, profileId } = await filledProfile(MAX_ROWS_PER_PROFILE)

    // La 1 se desmarca (más reciente) y la 2 se repite; la 99999999 es nueva y no entra.
    const response = await post(headers, {
      entries: [soul('1', 50, true), soul('2', 60), soul('99999999', 70)],
    })

    expect(response.status).toBe(413)
    expect(await response.json()).toMatchObject({ error: 'profile_full', stored: 2, skipped: 1 })
    const [one] = await payload.db.drizzle
      .select()
      .from(memberProgress)
      .where(sql`${memberProgress.profileId} = ${profileId} and ${memberProgress.key} = '1'`)
    expect(one).toMatchObject({ removed: true, at: 50 })
    expect(await rowsOf(profileId)).toBe(MAX_ROWS_PER_PROFILE)

    // Un envío solo de claves que ya están responde 200 aunque el perfil esté lleno.
    const known = await post(headers, { entries: [soul('3', 80), soul('4', 80, true)] })
    expect(known.status).toBe(200)
    expect(await known.json()).toMatchObject({ stored: 2, skipped: 0 })
  })

  it('el tope es de cada perfil: el lleno de un miembro no frena a otro', async () => {
    const full = await filledProfile(MAX_ROWS_PER_PROFILE)
    const other = await newMember()

    expect((await post(full.headers, { entries: souls(MAX_ROWS_PER_PROFILE * 2, 1) })).status).toBe(
      413,
    )
    expect(
      (await post(other.headers, { entries: souls(MAX_ROWS_PER_PROFILE * 2, 1) })).status,
    ).toBe(200)
  })
})

// PREM-1a (S23). Con Premium vencido solo el primer personaje guarda progreso; los demás se
// leen pero no se escriben.
describe('progreso de los personajes con Premium vencido', () => {
  async function lapsedWithTwo() {
    const who = await newMember()
    const first = await ensureDefaultProfile(who.id, payload.db.drizzle)
    await payload.db.drizzle
      .insert(memberEntitlement)
      .values({ memberId: who.id, source: 'manual', plan: 'beta', status: 'active' })
    const second = await createProfile(who.id, { name: 'Segunda' }, payload.db.drizzle)
    if (!second.ok) throw new Error('No creó el segundo personaje')
    return { ...who, first: first.id, second: second.profile.id }
  }
  const lapse = (memberId: string) =>
    payload.db.drizzle
      .update(memberEntitlement)
      .set({ currentPeriodEnd: new Date(NOW - 1000) })
      .where(eq(memberEntitlement.memberId, memberId))

  it('con Premium activo guarda en el segundo', async () => {
    const { headers, second } = await lapsedWithTwo()

    expect((await post(headers, { profile: second, entries: [soul('1', 1)] })).status).toBe(200)
  })

  it('vencido, el segundo da 403 profile_read_only sin guardar, y se sigue leyendo', async () => {
    const { id, headers, second } = await lapsedWithTwo()
    await post(headers, { profile: second, entries: [soul('1', 1)] })
    await lapse(id)

    const response = await post(headers, { profile: second, entries: [soul('2', 2)] })

    expect(response.status).toBe(403)
    expect(await response.json()).toEqual({ error: 'profile_read_only' })
    const read = await get(headers, `?profile=${second}`)
    expect(read.status).toBe(200)
    expect((await read.json()).entries.map((e: { key: string }) => e.key)).toEqual(['1'])
  })

  it('vencido, el primero sigue guardando, también sin nombrarlo', async () => {
    const { id, headers, first } = await lapsedWithTwo()
    await lapse(id)

    expect((await post(headers, { profile: first, entries: [soul('1', 1)] })).status).toBe(200)
    expect((await post(headers, { entries: [soul('2', 2)] })).status).toBe(200)
  })
})

describe('el contador de almas en POST /api/progress', () => {
  const counted = (key: string, at: number, value: unknown) => ({ kind: 'soul', key, at, value })
  const premiumMember = async () => {
    const who = await newMember()
    await ensureDefaultProfile(who.id, payload.db.drizzle)
    await payload.db.drizzle
      .insert(memberEntitlement)
      .values({ memberId: who.id, source: 'manual', plan: 'beta', status: 'active' })
    return who
  }
  const soulsOf = async (headers: Headers) => {
    const body = (await (await get(headers)).json()) as {
      entries: { kind: string; key: string; value: unknown; removed: boolean }[]
    }
    return body.entries.filter((e) => e.kind === 'soul')
  }

  it('con Premium guarda {n} y el GET lo devuelve; true sigue valiendo', async () => {
    const { headers } = await premiumMember()
    const res = await post(headers, {
      entries: [counted('1', 10, { n: 3 }), soul('2', 10), counted('3', 10, true)],
    })
    expect(res.status).toBe(200)
    expect(await soulsOf(headers)).toEqual([
      { kind: 'soul', key: '1', value: { n: 3 }, at: 10, removed: false },
      { kind: 'soul', key: '2', value: true, at: 10, removed: false },
      { kind: 'soul', key: '3', value: true, at: 10, removed: false },
    ])
  })

  it('sin Premium un {n} válido se guarda como true, sin error', async () => {
    const { headers } = await newMember()
    const res = await post(headers, { entries: [counted('1', 10, { n: 9 })] })
    expect(res.status).toBe(200)
    expect(await soulsOf(headers)).toEqual([
      { kind: 'soul', key: '1', value: true, at: 10, removed: false },
    ])
  })

  it.each([{ n: 'x' }, { n: 1 }, { n: 1000 }, { n: 2, otra: 1 }, [2]])(
    'un valor mal formado (%j) da 400 invalid_entries y no guarda nada',
    async (value) => {
      for (const who of [await newMember(), await premiumMember()]) {
        const res = await post(who.headers, { entries: [soul('7', 1), counted('1', 10, value)] })
        expect(res.status).toBe(400)
        expect(await res.json()).toEqual({ error: 'invalid_entries', indexes: [1] })
        expect(await soulsOf(who.headers)).toEqual([])
      }
    },
  )

  it('gana la hora más reciente con su contador, y en un empate el contador mayor', async () => {
    const { headers } = await premiumMember()
    await post(headers, { entries: [counted('1', 100, { n: 3 })] })
    await post(headers, { entries: [counted('1', 50, { n: 9 })] })
    expect((await soulsOf(headers))[0]!.value).toEqual({ n: 3 })
    await post(headers, { entries: [soul('1', 200)] })
    expect((await soulsOf(headers))[0]!.value).toBe(true)
    await post(headers, { entries: [counted('1', 200, { n: 4 })] })
    await post(headers, { entries: [counted('1', 200, { n: 2 })] })
    expect((await soulsOf(headers))[0]!.value).toEqual({ n: 4 })
    await post(headers, { entries: [soul('1', 300, true)] })
    expect(await soulsOf(headers)).toEqual([
      { kind: 'soul', key: '1', value: {}, at: 300, removed: true },
    ])
  })
})

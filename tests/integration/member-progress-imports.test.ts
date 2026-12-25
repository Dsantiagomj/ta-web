import { randomUUID } from 'node:crypto'

import { and, eq, inArray, sql } from '@payloadcms/db-postgres/drizzle'
import { testUtils } from 'better-auth/plugins'
import type { Payload } from 'payload'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'

import { createMemberAuth, settleMemberBackgroundTasks } from '@/lib/members/auth'
import { writeEntries } from '@/lib/members/progress'
import { createProfile, ensureDefaultProfile } from '@/lib/members/profiles'
import { handleProfilePost } from '@/lib/members/profiles-http'
import { MAX_IMPORTS_PER_MEMBER } from '@/lib/members/progress-imports'
import {
  handleImportUndoPost,
  handleImportsGet,
  handleImportsPost,
  handleProgressGet,
  handleProgressPost,
  type ProgressDeps,
} from '@/lib/members/progress-http'
import {
  member,
  memberEntitlement,
  memberProfile,
  memberProgress,
  memberProgressImport,
  memberProgressImportRow,
  memberRateLimit,
  memberSession,
} from '@/lib/members/schema'

import { untilSomeoneWaits } from './fixtures/locks'
import { startPayload } from './payload'

const captureException = vi.hoisted(() => vi.fn())
vi.mock('@sentry/nextjs', async (original) => ({
  ...(await original<typeof import('@sentry/nextjs')>()),
  captureException,
}))

// UX-02. Una importación es un lote: lo que cambia se apunta con su estado anterior y «Deshacer
// la importación» lo devuelve durante 30 días, sin tocar lo que cambió después.
const SECRET = 'secreto-de-pruebas-de-integracion-de-miembros-0123456789'
const ORIGIN = 'http://localhost:3000'
const ENV = { BETTER_AUTH_SECRET: SECRET, BETTER_AUTH_URL: ORIGIN }
const NOW = 1_800_000_000_000
const DAY = 24 * 60 * 60 * 1000

let payload: Payload
let auth: ReturnType<typeof newAuth>
const created: string[] = []
let clock = NOW

function newAuth() {
  return createMemberAuth(payload.db.drizzle, { env: ENV, plugins: [testUtils()] })
}

async function newMember(premium = false) {
  const { test } = await auth.$context
  const id = randomUUID()
  const saved = await test.saveUser(
    test.createUser({ id, email: `lote-${id}@torrentearcano.test`, name: 'Aventurera' }),
  )
  created.push(saved.id)
  if (premium) {
    await payload.db.drizzle
      .insert(memberEntitlement)
      .values({ memberId: saved.id, source: 'manual', plan: 'beta', status: 'active' })
  }
  const headers = await test.getAuthHeaders({ userId: saved.id })
  // Las pruebas adelantan el reloj meses: su sesión sigue viva, y la limpieza no se la lleva.
  await payload.db.drizzle
    .update(memberSession)
    .set({ expiresAt: new Date(NOW + 400 * DAY) })
    .where(eq(memberSession.userId, saved.id))
  const main = await ensureDefaultProfile(saved.id, payload.db.drizzle)
  return { id: saved.id, headers, main: main.id }
}

async function character(memberId: string, name: string) {
  const result = await createProfile(memberId, { name }, payload.db.drizzle)
  if (!result.ok) throw new Error(`No se creó ${name}`)
  return result.profile
}

const deps = (): ProgressDeps => ({ auth, db: payload.db.drizzle, now: () => clock, env: ENV })

function request(path: string, headers: Headers, method = 'GET', body?: unknown) {
  const h = new Headers(headers)
  h.set('origin', ORIGIN)
  if (body !== undefined) h.set('content-type', 'application/json')
  return new Request(`${ORIGIN}${path}`, {
    method,
    headers: h,
    ...(body !== undefined && { body: JSON.stringify(body) }),
  })
}

async function begin(headers: Headers, profile?: string) {
  const response = await handleImportsPost(
    request('/api/progress/imports', headers, 'POST', profile ? { profile } : {}),
    deps(),
  )
  const text = await response.clone().text()
  return { response, body: (text ? JSON.parse(text) : {}) as { id?: string; profile?: string } }
}

const push = (headers: Headers, body: Record<string, unknown>) =>
  handleProgressPost(request('/api/progress', headers, 'POST', body), deps())

const list = async (headers: Headers) => {
  const response = await handleImportsGet(request('/api/progress/imports', headers), deps())
  return { response, body: (await response.json()) as { imports: Record<string, unknown>[] } }
}

const undo = (headers: Headers, id: string) =>
  handleImportUndoPost(request(`/api/progress/imports/${id}/undo`, headers, 'POST'), id, deps())

const quest = (key: string, at: number, o: number | 'done' = 'done') => ({
  kind: 'quest',
  key,
  at,
  value: { o },
})

const rowsOf = (profileId: string) =>
  payload.db.drizzle
    .select()
    .from(memberProgress)
    .where(eq(memberProgress.profileId, profileId))
    .then((rows) => Object.fromEntries(rows.map((row) => [row.key, row])))

const snapshot = (importId: string) =>
  payload.db.drizzle
    .select()
    .from(memberProgressImportRow)
    .where(eq(memberProgressImportRow.importId, importId))
    .then((rows) => Object.fromEntries(rows.map((row) => [row.key, row])))

beforeAll(async () => {
  vi.stubEnv('MEMBERS_ENABLED', '1')
  payload = await startPayload()
  auth = newAuth()
})

afterAll(async () => {
  if (created.length > 0) {
    await payload.db.drizzle.delete(member).where(inArray(member.id, created))
    await payload.db.drizzle.delete(memberRateLimit).where(
      inArray(
        memberRateLimit.key,
        created.map((id) => `progress:${id}`),
      ),
    )
  }
  await payload.destroy()
  vi.unstubAllEnvs()
})

describe('empezar una importación', () => {
  it('sin perfil, el lote es del personaje principal', async () => {
    clock = NOW
    const { headers, main } = await newMember()
    const { response, body } = await begin(headers)
    expect(response.status).toBe(201)
    expect(response.headers.get('cache-control')).toBe('private, no-store')
    expect(body).toEqual({ id: expect.any(String), profile: main })
  })

  it('con el personaje que se elige (Premium)', async () => {
    const { id, headers } = await newMember(true)
    const ana = await character(id, 'Ana')
    const { response, body } = await begin(headers, ana.id)
    expect(response.status).toBe(201)
    expect(body.profile).toBe(ana.id)
  })

  it('un personaje de otra cuenta es 404; uno que no guarda sin Premium, 403', async () => {
    clock = NOW
    const other = await newMember(true)
    const { id, headers } = await newMember(true)
    expect((await begin(headers, other.main)).response.status).toBe(404)
    const second = await character(id, 'Segunda')
    // Premium vencido: el segundo personaje se lee pero no guarda (S23).
    await payload.db.drizzle
      .update(memberEntitlement)
      .set({ currentPeriodEnd: new Date(NOW - 1000) })
      .where(eq(memberEntitlement.memberId, id))
    const { response, body } = await begin(headers, second.id)
    expect(response.status).toBe(403)
    expect(body).toEqual({ error: 'profile_read_only' })
  })

  it('sin sesión es 401 y sin el Origin del sitio, 403', async () => {
    const anon = await handleImportsPost(
      request('/api/progress/imports', new Headers(), 'POST', {}),
      deps(),
    )
    expect(anon.status).toBe(401)
    const { headers } = await newMember()
    const h = new Headers(headers)
    h.set('origin', 'https://otro.example')
    const cross = await handleImportsPost(
      new Request(`${ORIGIN}/api/progress/imports`, { method: 'POST', headers: h }),
      deps(),
    )
    expect(cross.status).toBe(403)
  })

  it('guarda los 10 lotes más recientes de la cuenta: uno más borra el más antiguo con sus filas', async () => {
    const { id, headers } = await newMember()
    const ids: string[] = []
    for (let i = 0; i < MAX_IMPORTS_PER_MEMBER + 1; i++) {
      clock = NOW + i * 1000
      const importId = (await begin(headers)).body.id!
      await push(headers, { import: importId, entries: [quest(String(i), clock)] })
      ids.push(importId)
    }
    const batches = await payload.db.drizzle
      .select({ id: memberProgressImport.id })
      .from(memberProgressImport)
      .where(eq(memberProgressImport.memberId, id))
    expect(batches.map((batch) => batch.id).sort()).toEqual(ids.slice(1).sort())
    expect(await snapshot(ids[0]!)).toEqual({})
    expect(Object.keys(await snapshot(ids[1]!))).toEqual(['1'])
    expect((await undo(headers, ids[0]!)).status).toBe(404)
    clock = NOW
  })
  it('los lotes vacíos no cuentan para el tope de los que cambiaron algo', async () => {
    const { id, headers } = await newMember()
    clock = NOW
    const first = (await begin(headers)).body.id!
    await push(headers, { import: first, entries: [quest('100', clock)] })
    clock = NOW + 1000
    // Empezada y aún sin subir (sin red, una pestaña cerrada): no cambió nada todavía.
    const empty = (await begin(headers)).body.id!
    const ids: string[] = [first]
    for (let i = 0; i < MAX_IMPORTS_PER_MEMBER - 1; i++) {
      clock = NOW + 2000 + i * 1000
      const importId = (await begin(headers)).body.id!
      await push(headers, { import: importId, entries: [quest(String(i), clock)] })
      ids.push(importId)
    }
    const batches = await payload.db.drizzle
      .select({ id: memberProgressImport.id })
      .from(memberProgressImport)
      .where(eq(memberProgressImport.memberId, id))
    expect(batches.map((batch) => batch.id).sort()).toEqual([...ids, empty].sort())
    clock = NOW
  })

  it('un lote vacío sigue abierto horas después: lo que suba entonces entra en él', async () => {
    const { id, headers } = await newMember()
    clock = NOW
    const late = (await begin(headers)).body.id!
    clock = NOW + 5 * 60 * 60 * 1000
    const other = (await begin(headers)).body.id!
    await push(headers, { import: other, entries: [quest('7', clock)] })
    const response = await push(headers, { import: late, entries: [quest('100', clock)] })
    expect(response.status).toBe(200)
    expect(Object.keys(await snapshot(late))).toEqual(['100'])
    const batches = await payload.db.drizzle
      .select({ id: memberProgressImport.id })
      .from(memberProgressImport)
      .where(eq(memberProgressImport.memberId, id))
    expect(batches).toHaveLength(2)
    clock = NOW
  })

  it('los lotes vacíos tienen su propio tope: uno más borra el vacío más antiguo', async () => {
    const { id, headers } = await newMember()
    clock = NOW
    const kept = (await begin(headers)).body.id!
    await push(headers, { import: kept, entries: [quest('100', clock)] })
    const empties: string[] = []
    for (let i = 0; i < MAX_IMPORTS_PER_MEMBER + 1; i++) {
      clock = NOW + (i + 1) * 1000
      empties.push((await begin(headers)).body.id!)
    }
    const batches = await payload.db.drizzle
      .select({ id: memberProgressImport.id })
      .from(memberProgressImport)
      .where(eq(memberProgressImport.memberId, id))
    expect(batches.map((batch) => batch.id).sort()).toEqual([kept, ...empties.slice(1)].sort())
    clock = NOW
  })

  it('con vacíos presentes, el tope de los que cambiaron algo borra el más antiguo de ellos', async () => {
    const { id, headers } = await newMember()
    const full: string[] = []
    for (let i = 0; i < MAX_IMPORTS_PER_MEMBER; i++) {
      clock = NOW + i * 1000
      const importId = (await begin(headers)).body.id!
      await push(headers, { import: importId, entries: [quest(String(i), clock)] })
      full.push(importId)
    }
    const empties: string[] = []
    for (let i = 0; i < 3; i++) {
      clock = NOW + (20 + i) * 1000
      empties.push((await begin(headers)).body.id!)
    }
    clock = NOW + 30_000
    const last = (await begin(headers)).body.id!
    await push(headers, { import: last, entries: [quest('99', clock)] })
    const batches = await payload.db.drizzle
      .select({ id: memberProgressImport.id })
      .from(memberProgressImport)
      .where(eq(memberProgressImport.memberId, id))
    expect(batches.map((batch) => batch.id).sort()).toEqual(
      [...full.slice(1), ...empties, last].sort(),
    )
    clock = NOW
  })

  it('un lote vacío que está recibiendo su primera subida no lo borra el tope', async () => {
    const { id, headers } = await newMember()
    const empties: string[] = []
    for (let i = 0; i < MAX_IMPORTS_PER_MEMBER; i++) {
      clock = NOW + i * 1000
      empties.push((await begin(headers)).body.id!)
    }
    const uploading = empties[0]!
    clock = NOW + 60_000
    // La subida tiene el lote como writeEntries (FOR KEY SHARE) mientras empieza otra importación.
    await payload.db.drizzle.transaction(async (tx) => {
      await tx
        .select({ id: memberProgressImport.id })
        .from(memberProgressImport)
        .where(eq(memberProgressImport.id, uploading))
        .for('key share')
      expect((await begin(headers)).response.status).toBe(201)
    })
    const batches = await payload.db.drizzle
      .select({ id: memberProgressImport.id })
      .from(memberProgressImport)
      .where(eq(memberProgressImport.memberId, id))
    expect(batches.map((batch) => batch.id)).toContain(uploading)
    clock = NOW
  }, 15_000)

  it('uno reciente que se está subiendo no cambia cuál es el más antiguo que sobra', async () => {
    const { id, headers } = await newMember()
    const empties: string[] = []
    for (let i = 0; i < MAX_IMPORTS_PER_MEMBER; i++) {
      clock = NOW + i * 1000
      empties.push((await begin(headers)).body.id!)
    }
    clock = NOW + 60_000
    await payload.db.drizzle.transaction(async (tx) => {
      await tx
        .select({ id: memberProgressImport.id })
        .from(memberProgressImport)
        .where(eq(memberProgressImport.id, empties.at(-1)!))
        .for('key share')
      expect((await begin(headers)).response.status).toBe(201)
    })
    const batches = await payload.db.drizzle
      .select({ id: memberProgressImport.id })
      .from(memberProgressImport)
      .where(eq(memberProgressImport.memberId, id))
    expect(batches).toHaveLength(MAX_IMPORTS_PER_MEMBER)
    expect(batches.map((batch) => batch.id)).not.toContain(empties[0])
    clock = NOW
  }, 15_000)

  it('uno que cambió algo y se está deshaciendo no lo borra el tope; lo recoge el siguiente inicio', async () => {
    const { id, headers } = await newMember()
    const full: string[] = []
    for (let i = 0; i < MAX_IMPORTS_PER_MEMBER; i++) {
      clock = NOW + i * 1000
      const importId = (await begin(headers)).body.id!
      await push(headers, { import: importId, entries: [quest(String(i), clock)] })
      full.push(importId)
    }
    const undoing = full[0]!
    clock = NOW + 60_000
    // El deshacer tiene el lote como undoImport (FOR NO KEY UPDATE) mientras empieza otra.
    let next = ''
    await payload.db.drizzle.transaction(async (tx) => {
      await tx
        .select({ id: memberProgressImport.id })
        .from(memberProgressImport)
        .where(eq(memberProgressImport.id, undoing))
        .for('no key update')
      next = (await begin(headers)).body.id!
    })
    await push(headers, { import: next, entries: [quest('50', clock)] })
    const ids = async () =>
      (
        await payload.db.drizzle
          .select({ id: memberProgressImport.id })
          .from(memberProgressImport)
          .where(eq(memberProgressImport.memberId, id))
      ).map((batch) => batch.id)
    expect(await ids()).toContain(undoing)
    clock = NOW + 70_000
    await begin(headers)
    expect(await ids()).not.toContain(undoing)
    clock = NOW
  }, 15_000)

  it('varias importaciones a la vez de la misma cuenta respetan el tope', async () => {
    const { id, headers } = await newMember()
    clock = NOW
    const started = await Promise.all(
      Array.from({ length: MAX_IMPORTS_PER_MEMBER + 4 }, () => begin(headers)),
    )
    expect(started.every(({ response }) => response.status === 201)).toBe(true)
    const batches = await payload.db.drizzle
      .select({ id: memberProgressImport.id })
      .from(memberProgressImport)
      .where(eq(memberProgressImport.memberId, id))
    expect(batches).toHaveLength(MAX_IMPORTS_PER_MEMBER)
  })
})

describe('subir con el lote', () => {
  it('apunta cómo estaba cada fila que cambia; lo que no cambia, no', async () => {
    clock = NOW
    const { headers } = await newMember()
    await push(headers, { entries: [quest('1', 100, 2), quest('2', 500)] })
    const { body } = await begin(headers)
    const response = await push(headers, {
      import: body.id,
      entries: [quest('1', 200), quest('2', 400, 1), quest('3', 300)],
    })
    expect(response.status).toBe(200)
    const rows = await snapshot(body.id!)
    // «1» cambió: su estado anterior. «3» no existía: todo null. «2» perdió (más viejo): nada.
    expect(rows['1']).toMatchObject({
      prevValue: { o: 2 },
      prevAt: 100,
      prevRemoved: false,
      newAt: 200,
    })
    expect(rows['3']).toMatchObject({
      prevValue: null,
      prevAt: null,
      prevRemoved: null,
      newAt: 300,
    })
    expect(rows['2']).toBeUndefined()
  })

  it('la misma clave dos veces en el lote guarda el primer estado y la última hora', async () => {
    const { headers } = await newMember()
    await push(headers, { entries: [quest('1', 100, 2)] })
    const { body } = await begin(headers)
    await push(headers, { import: body.id, entries: [quest('1', 200, 3)] })
    await push(headers, { import: body.id, entries: [quest('1', 300)] })
    expect((await snapshot(body.id!))['1']).toMatchObject({
      prevValue: { o: 2 },
      prevAt: 100,
      newAt: 300,
    })
  })

  it('un lote de otra cuenta, de otro personaje o ya deshecho es 400 y no escribe nada', async () => {
    const other = await newMember()
    const theirs = (await begin(other.headers)).body.id
    const { id, headers, main } = await newMember(true)
    const ana = await character(id, 'Ana')
    const forAna = (await begin(headers, ana.id)).body.id
    for (const [importId, profile] of [
      [theirs, undefined],
      [forAna, main],
      ['00000000-0000-4000-8000-000000000000', undefined],
      ['no-es-un-uuid', undefined],
    ]) {
      const response = await push(headers, {
        import: importId,
        ...(profile && { profile }),
        entries: [quest('9', 100)],
      })
      expect(response.status).toBe(400)
      expect(await response.json()).toEqual({ error: 'invalid_import' })
    }
    expect(await rowsOf(main)).toEqual({})
    const done = (await begin(headers)).body.id!
    await push(headers, { import: done, entries: [quest('8', 100)] })
    await undo(headers, done)
    const again = await push(headers, { import: done, entries: [quest('7', 100)] })
    expect(again.status).toBe(400)
  })
})

describe('el tope de filas con el lote', () => {
  it('lo que ya existe se apunta; lo nuevo no entra ni se apunta', async () => {
    clock = NOW
    const { headers, main } = await newMember()
    await push(headers, { entries: [quest('1', 100, 2)] })
    // Llena el perfil hasta el tope con filas de relleno.
    const { MAX_ROWS_PER_PROFILE } = await import('@/lib/members/progress')
    await payload.db.drizzle.execute(sql`
      insert into member_progress (profile_id, kind, key, value, at)
      select ${main}, 'soul', (100000 + n)::text, '{}'::jsonb, 1
      from generate_series(1, ${MAX_ROWS_PER_PROFILE - 1}) as n`)
    const importId = (await begin(headers)).body.id!
    const response = await push(headers, {
      import: importId,
      entries: [quest('1', 200), quest('2', 200)],
    })
    expect(response.status).toBe(413)
    expect(await response.json()).toMatchObject({ error: 'profile_full', stored: 1 })
    const rows = await snapshot(importId)
    expect(Object.keys(rows)).toEqual(['1'])
    expect(rows['1']).toMatchObject({ prevValue: { o: 2 }, prevAt: 100, newAt: 200 })
  })
})

describe('las importaciones de la cuenta', () => {
  it('lista las de los últimos 30 días con su personaje y cuántas filas cambiaron', async () => {
    clock = NOW
    const { id, headers } = await newMember(true)
    const ana = await character(id, 'Ana')
    const old = (await begin(headers)).body.id!
    await push(headers, { import: old, entries: [quest('1', 100)] })
    clock = NOW + 31 * DAY
    const recent = (await begin(headers, ana.id)).body.id!
    await push(headers, {
      import: recent,
      profile: ana.id,
      entries: [quest('1', 100), quest('2', 100)],
    })
    // Un lote sin nada cambiado (se empezó y no subió nada) no aparece.
    await begin(headers)
    const { response, body } = await list(headers)
    expect(response.status).toBe(200)
    expect(body.imports).toEqual([
      {
        id: recent,
        profile: { id: ana.id, name: 'Ana' },
        createdAt: new Date(NOW + 31 * DAY).toISOString(),
        undoneAt: null,
        changed: 2,
      },
    ])
    // Deshecha, sigue en la lista con su fecha.
    clock = NOW + 32 * DAY
    await undo(headers, recent)
    expect((await list(headers)).body.imports[0]).toMatchObject({
      id: recent,
      undoneAt: new Date(NOW + 32 * DAY).toISOString(),
    })
    const anon = await handleImportsGet(request('/api/progress/imports', new Headers()), deps())
    expect(anon.status).toBe(401)
    const stranger = await newMember()
    expect((await list(stranger.headers)).body.imports).toEqual([])
  })
})

describe('deshacer la importación', () => {
  it('devuelve lo que la importación cambió, con la hora de ahora, y deja lo que cambió después', async () => {
    clock = NOW
    const { headers, main } = await newMember()
    await push(headers, { entries: [quest('1', 100, 2), quest('2', 100, 1)] })
    const importId = (await begin(headers)).body.id!
    await push(headers, {
      import: importId,
      entries: [quest('1', 200), quest('2', 200), quest('3', 200)],
    })
    // Después de importar, el miembro cambia «2» a mano: eso se queda.
    await push(headers, { entries: [quest('2', 250, 4)] })

    clock = NOW + DAY
    const response = await undo(headers, importId)
    expect(response.status).toBe(200)
    expect(await response.json()).toEqual({ restored: 2, kept: 1, now: NOW + DAY })

    const rows = await rowsOf(main)
    expect(rows['1']).toMatchObject({ value: { o: 2 }, at: NOW + DAY, removed: false })
    expect(rows['2']).toMatchObject({ value: { o: 4 }, at: 250, removed: false })
    // «3» no existía antes: queda borrado, para que los navegadores lo quiten también.
    expect(rows['3']).toMatchObject({ value: {}, at: NOW + DAY, removed: true })

    const [batch] = await payload.db.drizzle
      .select()
      .from(memberProgressImport)
      .where(eq(memberProgressImport.id, importId))
    expect(batch!.undoneAt).toEqual(new Date(NOW + DAY))

    // Los navegadores lo traen con el siguiente pull.
    const pulled = await handleProgressGet(request(`/api/progress?since=${NOW}`, headers), deps())
    const keys = ((await pulled.json()) as { entries: { key: string }[] }).entries.map((e) => e.key)
    expect(keys.sort()).toEqual(['1', '3'])
  })

  it('una fila que estaba borrada antes vuelve a estar borrada', async () => {
    clock = NOW
    const { headers, main } = await newMember()
    await push(headers, { entries: [{ kind: 'quest', key: '1', at: 100, removed: true }] })
    const importId = (await begin(headers)).body.id!
    await push(headers, { import: importId, entries: [quest('1', 200)] })
    await undo(headers, importId)
    expect((await rowsOf(main))['1']).toMatchObject({ value: {}, removed: true, at: NOW })
  })

  it('dos veces es 409; de otra cuenta, 404; pasados 30 días, 404', async () => {
    clock = NOW
    const { headers } = await newMember()
    const importId = (await begin(headers)).body.id!
    await push(headers, { import: importId, entries: [quest('1', 200)] })
    expect((await undo(headers, importId)).status).toBe(200)
    const twice = await undo(headers, importId)
    expect(twice.status).toBe(409)
    expect(await twice.json()).toEqual({ error: 'already_undone' })

    const other = await newMember()
    const theirs = (await begin(other.headers)).body.id!
    expect((await undo(headers, theirs)).status).toBe(404)
    expect((await undo(headers, 'no-es-un-uuid')).status).toBe(404)

    const late = (await begin(headers)).body.id!
    await push(headers, { import: late, entries: [quest('2', 200)] })
    clock = NOW + 31 * DAY
    expect((await undo(headers, late)).status).toBe(404)
    const profile = (await begin(headers)).body.profile!
    expect((await rowsOf(profile))['2']).toMatchObject({ removed: false })
  })

  it('una escritura que llega con el lote ya deshecho no entra (comprobado dentro de su transacción)', async () => {
    clock = NOW
    const { headers, main } = await newMember()
    const importId = (await begin(headers)).body.id!
    await push(headers, { import: importId, entries: [quest('1', 100)] })
    await undo(headers, importId)
    // Es la que pasó la comprobación de la petición justo antes de que el deshacer terminara.
    const result = await writeEntries(
      payload.db.drizzle,
      main,
      [{ kind: 'quest', key: '2', value: { o: 'done' }, at: 100, removed: false }],
      { importId },
    )
    expect(result).toMatchObject({ stored: 0, closed: true })
    expect((await rowsOf(main))['2']).toBeUndefined()
    expect((await snapshot(importId))['2']).toBeUndefined()
  })

  it('deshacer a la vez que se sube con el lote: sin errores y nada queda fuera del deshacer', async () => {
    clock = NOW
    const { headers, main } = await newMember()
    for (let round = 0; round < 15; round++) {
      const importId = (await begin(headers)).body.id!
      await push(headers, { import: importId, entries: [quest(`a${round}`, 100)] })
      const [uploaded, undone] = await Promise.all([
        push(headers, { import: importId, entries: [quest(`b${round}`, 100)] }),
        undo(headers, importId),
      ])
      expect([uploaded.status, undone.status]).not.toContain(500)
      expect(undone.status).toBe(200)
      // O la subida entró antes y el deshacer la quitó, o llegó tarde y el lote ya no la admitió.
      const row = (await rowsOf(main))[`b${round}`]
      if (uploaded.status === 200) expect(row).toMatchObject({ removed: true })
      else {
        expect(uploaded.status).toBe(400)
        expect(row).toBeUndefined()
      }
    }
  })

  it('borrar el lote mientras se sube con él: la subida no entra (400) y no falla con un 500', async () => {
    const { headers } = await newMember()
    const importId = (await begin(headers)).body.id!
    let pending: Promise<Response> | undefined
    await payload.db.drizzle.transaction(async (tx) => {
      // El borrado de `createImport` (caducado o pasado del tope), aún sin confirmar.
      await tx.delete(memberProgressImport).where(eq(memberProgressImport.id, importId))
      pending = push(headers, { import: importId, entries: [quest('1', 200)] })
      await new Promise((resolve) => setTimeout(resolve, 300))
    })
    const response = await pending!
    expect(response.status).toBe(400)
    expect(await response.json()).toEqual({ error: 'invalid_import' })
  })

  it('una marca importada con la hora un poco adelantada se deshace con una hora mayor que la suya', async () => {
    clock = NOW
    const { headers, main } = await newMember()
    await push(headers, { entries: [quest('1', 100, 2)] })
    const importId = (await begin(headers)).body.id!
    // Un reloj de navegador dos minutos adelantado: el servidor lo admite (hasta cinco).
    await push(headers, { import: importId, entries: [quest('1', NOW + 120_000)] })
    clock = NOW + 1000
    expect(await (await undo(headers, importId)).json()).toMatchObject({ restored: 1, kept: 0 })
    // Si quedara con NOW + 1000, los navegadores que tienen la marca importada la conservarían.
    expect((await rowsOf(main))['1']).toMatchObject({ value: { o: 2 }, at: NOW + 120_001 })
  })

  it('una marca que la importación borró vuelve al deshacer', async () => {
    clock = NOW
    const { headers, main } = await newMember()
    await push(headers, { entries: [quest('1', 100, 3)] })
    const importId = (await begin(headers)).body.id!
    await push(headers, {
      import: importId,
      entries: [{ kind: 'quest', key: '1', at: 200, removed: true }],
    })
    await undo(headers, importId)
    expect((await rowsOf(main))['1']).toMatchObject({ value: { o: 3 }, removed: false, at: NOW })
  })

  it('sin el Origin del sitio es 403; un personaje que ya no guarda, 403 profile_read_only', async () => {
    clock = NOW
    const { id, headers } = await newMember(true)
    const second = await character(id, 'Segunda')
    const importId = (await begin(headers, second.id)).body.id!
    await push(headers, { import: importId, profile: second.id, entries: [quest('1', 100)] })
    const h = new Headers(headers)
    h.set('origin', 'https://otro.example')
    const cross = await handleImportUndoPost(
      new Request(`${ORIGIN}/api/progress/imports/${importId}/undo`, {
        method: 'POST',
        headers: h,
      }),
      importId,
      deps(),
    )
    expect(cross.status).toBe(403)
    await payload.db.drizzle
      .update(memberEntitlement)
      .set({ currentPeriodEnd: new Date(NOW - 1000) })
      .where(eq(memberEntitlement.memberId, id))
    const readOnly = await undo(headers, importId)
    expect(readOnly.status).toBe(403)
    expect(await readOnly.json()).toEqual({ error: 'profile_read_only' })
    expect((await rowsOf(second.id))['1']).toMatchObject({ removed: false })
  })

  it('borrar la cuenta borra sus lotes', async () => {
    const { id, headers } = await newMember()
    const importId = (await begin(headers)).body.id!
    await push(headers, { import: importId, entries: [quest('1', 200)] })
    await payload.db.drizzle.delete(member).where(eq(member.id, id))
    expect(await snapshot(importId)).toEqual({})
    const batches = await payload.db.drizzle
      .select()
      .from(memberProgressImport)
      .where(and(eq(memberProgressImport.id, importId)))
    expect(batches).toEqual([])
  })
})

// Vencidas ya no se pueden deshacer: se borran para todas las cuentas tras responder a una
// sincronización, como mucho una vez por hora. Cada prueba adelanta el reloj más de una hora
// desde la anterior, así que su primera sincronización siempre limpia.
describe('las importaciones vencidas', () => {
  const HOUR = 60 * 60 * 1000
  const ids = async (memberId: string) =>
    (
      await payload.db.drizzle
        .select({ id: memberProgressImport.id })
        .from(memberProgressImport)
        .where(eq(memberProgressImport.memberId, memberId))
    ).map((row) => row.id)
  const batch = async (owner: { id: string; main: string }, createdAt: number) => {
    const [row] = await payload.db.drizzle
      .insert(memberProgressImport)
      .values({ memberId: owner.id, profileId: owner.main, createdAt: new Date(createdAt) })
      .returning({ id: memberProgressImport.id })
    return row!.id
  }
  const at = async <T>(time: number, run: () => Promise<T>): Promise<T> => {
    clock = time
    try {
      const result = await run()
      await settleMemberBackgroundTasks()
      return result
    } finally {
      clock = NOW
    }
  }

  it('sincronizar borra las de más de 30 días de cualquier cuenta, con sus filas, y nada más', async () => {
    const other = await newMember()
    const { body } = await begin(other.headers)
    await push(other.headers, { entries: [quest('901', NOW)], import: body.id })
    const later = NOW + 30 * DAY + 1
    // Justo en el límite todavía se puede deshacer: se queda.
    const live = await batch(other, later - 30 * DAY)
    const progress = await rowsOf(other.main)

    const me = await newMember()
    const response = await at(later, () => push(me.headers, { entries: [quest('902', NOW)] }))

    expect(response.status).toBe(200)
    expect(await ids(other.id)).toEqual([live])
    expect(await snapshot(body.id!)).toEqual({})
    expect(await rowsOf(other.main)).toEqual(progress)
    expect(progress).toHaveProperty('901')
  })

  it('leer el progreso también limpia, y dos veces en la misma hora solo una', async () => {
    const me = await newMember()
    const start = NOW + 40 * DAY
    const read = () => handleProgressGet(request('/api/progress', me.headers), deps())
    await batch(me, start - 31 * DAY)
    expect((await at(start, read)).status).toBe(200)
    expect(await ids(me.id)).toEqual([])

    const next = await batch(me, start - 31 * DAY)
    await at(start + HOUR - 1, read)
    expect(await ids(me.id)).toEqual([next])
    await at(start + HOUR, read)
    expect(await ids(me.id)).toEqual([])
  })

  it('un lote que se está deshaciendo se salta, sin esperar por él', async () => {
    const me = await newMember()
    const start = NOW + 50 * DAY
    const busy = await batch(me, start - 31 * DAY)
    await payload.db.drizzle.transaction(async (tx) => {
      await tx
        .select()
        .from(memberProgressImport)
        .where(eq(memberProgressImport.id, busy))
        .for('no key update')
      await at(start, () => push(me.headers, { entries: [quest('903', NOW)] }))
    })
    expect(await ids(me.id)).toEqual([busy])
  })

  it('si la limpieza falla, la sincronización responde igual, se apunta y se repite a la hora, no en cada una', async () => {
    const me = await newMember()
    const start = NOW + 60 * DAY
    await batch(me, start - 31 * DAY)
    captureException.mockClear()
    const failure = new Error('sin base')
    const broken = new Proxy(payload.db.drizzle, {
      get(target, key) {
        if (key === 'delete') {
          return () => {
            throw failure
          }
        }
        const value = Reflect.get(target, key) as unknown
        return typeof value === 'function' ? (value as () => unknown).bind(target) : value
      },
    })
    const response = await at(start, () =>
      handleProgressPost(
        request('/api/progress', me.headers, 'POST', { entries: [quest('904', NOW)] }),
        { ...deps(), db: broken },
      ),
    )
    expect(response.status).toBe(200)
    expect(await rowsOf(me.main)).toHaveProperty('904')
    // La otra limpieza que va con la sincronización, la de las sesiones, se apunta aparte.
    expect(captureException.mock.calls.filter(([, context]) => !context)).toEqual([[failure]])
    expect(await ids(me.id)).toHaveLength(1)

    await at(start + HOUR - 1, () => push(me.headers, { entries: [quest('905', NOW)] }))
    expect(await ids(me.id)).toHaveLength(1)
    await at(start + HOUR, () => push(me.headers, { entries: [quest('906', NOW)] }))
    expect(await ids(me.id)).toEqual([])
  })
})

// Empezar una importación borraba primero los lotes vencidos y después necesitaba al miembro y al
// personaje: con la cuenta borrándose al revés, cada transacción esperaba a la otra y Postgres
// cancelaba una (40P01).
describe('importar o guardar mientras se borra la cuenta o el personaje', () => {
  /** `other` empieza con la fila ya bloqueada por el borrado, que termina con ella esperando. */
  async function duringDeletion(
    remove: { from: typeof member | typeof memberProfile; id: string },
    other: () => Promise<Response>,
  ): Promise<Response> {
    let answer: Promise<Response> | undefined
    await payload.db.drizzle.transaction(async (tx) => {
      const row = eq(remove.from.id, remove.id)
      await tx.select({ id: remove.from.id }).from(remove.from).where(row).for('update')
      // La cuenta bloquea también sus personajes, como `deleteAccountData`.
      if (remove.from === member) {
        const mine = eq(memberProfile.memberId, remove.id)
        await tx.select({ id: memberProfile.id }).from(memberProfile).where(mine).for('update')
      }
      answer = other()
      await untilSomeoneWaits(tx)
      await tx.delete(remove.from).where(row)
    })
    return answer!
  }

  const expired = (owner: { id: string; main: string }) =>
    payload.db.drizzle
      .insert(memberProgressImport)
      .values({ memberId: owner.id, profileId: owner.main, createdAt: new Date(NOW - 31 * DAY) })

  // Eliminar la cuenta se lleva sus personajes a la vez: 401, y no es un error. Un personaje que falta
  // con la cuenta en su sitio sí lo es (gone.ts).
  describe.each([
    {
      what: 'la cuenta',
      target: (me: { id: string; main: string }) => ({ from: member, id: me.id }),
      status: 401,
      errors: 0,
    },
    {
      what: 'solo el personaje',
      target: (me: { id: string; main: string }) => ({ from: memberProfile, id: me.main }),
      status: 500,
      errors: 1,
    },
  ])('mientras se borra $what', ({ target, status, errors }) => {
    it(`empezar una importación responde ${status} y el borrado termina`, async () => {
      const me = await newMember()
      await expired(me)
      captureException.mockClear()
      const response = await duringDeletion(target(me), () =>
        handleImportsPost(request('/api/progress/imports', me.headers, 'POST', {}), deps()),
      )
      expect(response.status).toBe(status)
      expect(captureException).toHaveBeenCalledTimes(errors)
    })

    it(`guardar progreso responde ${status} y el borrado termina`, async () => {
      const me = await newMember()
      captureException.mockClear()
      const response = await duringDeletion(target(me), () =>
        push(me.headers, { entries: [quest('907', NOW)] }),
      )
      expect(response.status).toBe(status)
      expect(captureException).toHaveBeenCalledTimes(errors)
    })
  })

  // Sin personaje todavía, guardar o importar crea uno provisional: con la cuenta ya borrada no
  // hay de quién.
  it.each([
    [
      'guardar progreso',
      (me: { headers: Headers }) => push(me.headers, { entries: [quest('908', NOW)] }),
    ],
    [
      'empezar una importación',
      (me: { headers: Headers }) =>
        handleImportsPost(request('/api/progress/imports', me.headers, 'POST', {}), deps()),
    ],
    [
      'crear el personaje',
      (me: { headers: Headers }) =>
        handleProfilePost(request('/api/personajes', me.headers, 'POST', { name: 'Lin' }), deps()),
    ],
  ])('%s sin personaje mientras se borra la cuenta responde 401', async (_, other) => {
    const me = await newMember()
    await payload.db.drizzle.delete(memberProfile).where(eq(memberProfile.memberId, me.id))
    captureException.mockClear()
    const response = await duringDeletion({ from: member, id: me.id }, () => other(me))
    expect(response.status).toBe(401)
    expect(captureException).not.toHaveBeenCalled()
  })
})

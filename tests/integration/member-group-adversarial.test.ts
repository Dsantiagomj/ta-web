import { randomUUID } from 'node:crypto'

import { eq, inArray } from '@payloadcms/db-postgres/drizzle'
import { testUtils } from 'better-auth/plugins'
import type { Payload } from 'payload'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest'

import { createMemberAuth } from '@/lib/members/auth'
import { MAX_GROUP_MEMBERS, type ChecklistInfo, type GroupView } from '@/lib/members/groups'
import {
  handleGroupDelete,
  handleGroupInvite,
  handleGroupJoin,
  handleGroupMemberDelete,
  handleGroupsCreate,
  handleGroupsGet,
  type GroupsDeps,
} from '@/lib/members/groups-http'
import { createProfile } from '@/lib/members/profiles'
import { SHARED_LIMIT } from '@/lib/members/rate-limit'
import {
  member,
  memberEntitlement,
  memberGroup,
  memberGroupMember,
  memberProfile,
  memberRateLimit,
} from '@/lib/members/schema'

import { startPayload } from './payload'

// PREM-7. Las pruebas adversarias de los grupos de checklist (origen falso, entradas a la vez,
// enlaces caducados o cambiados, límite de peticiones, exportación) por sus manejadores contra un
// Postgres de verdad, con sesiones reales (plugin de pruebas de Better Auth).
const SECRET = 'secreto-de-pruebas-de-integracion-de-miembros-0123456789'
const ORIGIN = 'http://localhost:3000'
const NOW = 1_800_000_000_000
const DAY = 24 * 60 * 60 * 1000
const CHECKLIST = 910_001
const OTHER_CHECKLIST = 910_002
const STEPS = ['paso-a', 'paso-b', 'paso-c']
const INFO: ChecklistInfo = {
  id: CHECKLIST,
  slug: 'silvestre-de-prueba',
  name: 'Silvestre',
  stepIds: STEPS,
}

let payload: Payload
let auth: ReturnType<typeof newAuth>
let clock = NOW
const created: string[] = []

function newAuth() {
  return createMemberAuth(payload.db.drizzle, {
    env: { BETTER_AUTH_SECRET: SECRET, BETTER_AUTH_URL: ORIGIN },
    plugins: [testUtils()],
  })
}

type Who = { id: string; headers: Headers; profile: string }

/** Un miembro con un personaje (clase, sexo y nombre), Premium o no. */
async function newMember(premium: boolean, name = 'Aventura'): Promise<Who> {
  const { test } = await auth.$context
  const id = randomUUID()
  const saved = await test.saveUser(
    test.createUser({ id, email: `grupo-${id}@torrentearcano.test`, name: 'Cuenta' }),
  )
  created.push(saved.id)
  const db = payload.db.drizzle
  if (premium) {
    await db
      .insert(memberEntitlement)
      .values({ memberId: saved.id, source: 'manual', plan: 'beta', status: 'active' })
  }
  const profile = await createProfile(
    saved.id,
    { name, breedId: 1, gender: 'f', server: 'Dakal' },
    db,
  )
  if (!profile.ok) throw new Error('No creó el personaje')
  const headers = await test.getAuthHeaders({ userId: saved.id })
  return { id: saved.id, headers, profile: profile.profile.id }
}

/** Un segundo personaje, que una cuenta sin Premium ve pero no escribe (S23). */
async function secondProfile(memberId: string, name = 'Segundo'): Promise<string> {
  const [row] = await payload.db.drizzle
    .insert(memberProfile)
    .values({
      memberId,
      name,
      breedId: 2,
      gender: 'm',
      createdAt: new Date(Date.now() + 5000),
    })
    .returning({ id: memberProfile.id })
  return row!.id
}

const lapse = (memberId: string) =>
  payload.db.drizzle
    .update(memberEntitlement)
    .set({ status: 'revoked' })
    .where(eq(memberEntitlement.memberId, memberId))

const deps = (extra: Partial<GroupsDeps> = {}): GroupsDeps => ({
  auth,
  db: payload.db.drizzle,
  now: () => clock,
  env: { BETTER_AUTH_SECRET: SECRET, BETTER_AUTH_URL: ORIGIN },
  checklistOf: async (id) =>
    id === CHECKLIST ? INFO : id === OTHER_CHECKLIST ? { ...INFO, id, slug: 'otra' } : null,
  ...extra,
})

const json = (headers: Headers, method: string, body?: unknown, origin: string | null = ORIGIN) => {
  const out = new Headers(headers)
  if (origin) out.set('origin', origin)
  if (body !== undefined) out.set('content-type', 'application/json')
  return { method, headers: out, ...(body !== undefined && { body: JSON.stringify(body) }) }
}

const get = (headers: Headers, who: string, checklist: number | string = CHECKLIST) =>
  handleGroupsGet(
    new Request(`${ORIGIN}/api/grupos?checklist=${checklist}&profile=${who}`, { headers }),
    deps(),
  )

const create = (headers: Headers, profile: string, checklist: number = CHECKLIST) =>
  handleGroupsCreate(
    new Request(`${ORIGIN}/api/grupos`, json(headers, 'POST', { checklist, profile })),
    deps(),
  )

const join = (headers: Headers, code: string, profile: string) =>
  handleGroupJoin(
    new Request(`${ORIGIN}/api/grupos/invitacion/${code}`, json(headers, 'POST', { profile })),
    code,
    deps(),
  )

const rotate = (headers: Headers, groupId: string) =>
  handleGroupInvite(
    new Request(`${ORIGIN}/api/grupos/${groupId}/enlace`, json(headers, 'POST')),
    groupId,
    deps(),
  )

const destroy = (headers: Headers, groupId: string) =>
  handleGroupDelete(
    new Request(`${ORIGIN}/api/grupos/${groupId}`, json(headers, 'DELETE')),
    groupId,
    deps(),
  )

const remove = (headers: Headers, groupId: string, profile: string) =>
  handleGroupMemberDelete(
    new Request(`${ORIGIN}/api/grupos/${groupId}/miembros/${profile}`, json(headers, 'DELETE')),
    groupId,
    profile,
    deps(),
  )

/** El dueño Premium con su grupo hecho en la checklist de prueba. */
async function newGroup(): Promise<{ owner: Who; group: GroupView; code: string }> {
  const owner = await newMember(true, 'Dueña')
  const response = await create(owner.headers, owner.profile)
  expect(response.status).toBe(201)
  const { group } = (await response.json()) as { group: GroupView }
  return { owner, group, code: group.invite!.code }
}

const rows = (groupId: string) =>
  payload.db.drizzle.select().from(memberGroupMember).where(eq(memberGroupMember.groupId, groupId))

const previousFlag = process.env.MEMBERS_ENABLED

beforeAll(async () => {
  payload = await startPayload()
  auth = newAuth()
})

beforeEach(() => {
  process.env.MEMBERS_ENABLED = '1'
  clock = NOW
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
const status = async (p: Promise<Response>) => (await p).status

const mutations = (who: Who, g: { id: string }, other: string) => ({
  create: () =>
    handleGroupsCreate(
      new Request(
        `${ORIGIN}/api/grupos`,
        json(who.headers, 'POST', { checklist: CHECKLIST, profile: who.profile }, ORIGIN),
      ),
      deps(),
    ),
  rotate: (o: string | null) =>
    handleGroupInvite(
      new Request(`${ORIGIN}/api/grupos/${g.id}/enlace`, json(who.headers, 'POST', undefined, o)),
      g.id,
      deps(),
    ),
  destroy: (o: string | null) =>
    handleGroupDelete(
      new Request(`${ORIGIN}/api/grupos/${g.id}`, json(who.headers, 'DELETE', undefined, o)),
      g.id,
      deps(),
    ),
  kick: (o: string | null) =>
    handleGroupMemberDelete(
      new Request(`${ORIGIN}/x`, json(who.headers, 'DELETE', undefined, o)),
      g.id,
      other,
      deps(),
    ),
  join: (o: string | null, code: string) =>
    handleGroupJoin(
      new Request(`${ORIGIN}/x`, json(who.headers, 'POST', { profile: who.profile }, o)),
      code,
      deps(),
    ),
})

describe('los grupos frente a quien intenta saltarse las reglas', () => {
  it('con un origen ajeno, ausente o parecido, cada cambio da 403 y no toca nada', async () => {
    const { owner, group, code } = await newGroup()
    const joiner = await newMember(false, 'Nuevo')
    const m = await newMember(false, 'Otro')
    await join(m.headers, code, m.profile)
    const mo = mutations(owner, group, m.profile)
    const mj = mutations(joiner, group, m.profile)
    for (const o of [
      null,
      'null',
      'https://otro.test',
      'http://localhost:3000.evil.com',
      'http://localhost:3001',
      'https://localhost:3000',
    ]) {
      expect(await status(mo.rotate(o))).toBe(403)
      expect(await status(mo.destroy(o))).toBe(403)
      expect(await status(mo.kick(o))).toBe(403)
      expect(await status(mj.join(o, code))).toBe(403)
    }
    expect((await rows(group.id)).length).toBe(2)
    const [g] = await payload.db.drizzle
      .select()
      .from(memberGroup)
      .where(eq(memberGroup.id, group.id))
    expect(g!.inviteCode).toBe(code)
  })

  it('ni un miembro ni alguien de fuera cambia el enlace, borra o saca, tampoco adivinando ids', async () => {
    const a = await newGroup()
    const b = await newGroup()
    const m = await newMember(true, 'Miembro')
    await join(m.headers, a.code, m.profile)
    const outsider = await newMember(true, 'Ajeno')
    // Un miembro de A
    expect(await status(rotate(m.headers, a.group.id))).toBe(404)
    expect(await status(destroy(m.headers, a.group.id))).toBe(404)
    expect(await status(remove(m.headers, a.group.id, a.owner.profile))).toBe(404)
    // La dueña de B intenta sacar al miembro de A con el id de B y con el de A
    expect(await status(remove(b.owner.headers, b.group.id, m.profile))).toBe(404)
    expect(await status(remove(b.owner.headers, a.group.id, m.profile))).toBe(404)
    expect(await status(destroy(b.owner.headers, a.group.id))).toBe(404)
    expect(await status(rotate(b.owner.headers, a.group.id))).toBe(404)
    // Alguien de fuera
    expect(await status(remove(outsider.headers, a.group.id, m.profile))).toBe(404)
    expect((await rows(a.group.id)).length).toBe(2)
    // Leer el grupo con el personaje de otro
    expect(await status(get(outsider.headers, m.profile))).toBe(404)
    expect(await status(get(outsider.headers, a.owner.profile))).toBe(404)
    // Con su propio personaje, alguien de fuera no ve grupo ni datos
    const r = await get(outsider.headers, outsider.profile)
    expect(await r.json()).toEqual({ premium: true, group: null })
  })

  it('una cuenta que entra a la vez con dos personajes queda con una sola fila, sin 500', async () => {
    const { group, code } = await newGroup()
    const m = await newMember(true, 'Uno')
    const p2 = await secondProfile(m.id, 'Dos')
    const res = await Promise.all([
      join(m.headers, code, m.profile),
      join(m.headers, code, p2),
      join(m.headers, code, p2),
      join(m.headers, code, m.profile),
    ])
    const st = res.map((x) => x.status).sort()
    expect(st.every((s) => s === 200 || s === 409 || s === 403)).toBe(true)
    expect((await rows(group.id)).filter((r) => r.memberId === m.id).length).toBe(1)
  })

  it('entradas, cambios de enlace y salidas a la vez nunca pasan de 8 ni dan 500', async () => {
    const { owner, group, code } = await newGroup()
    const ms = await Promise.all(Array.from({ length: 10 }, (_, i) => newMember(false, `M${i}`)))
    const ops = [
      ...ms.map((x) => join(x.headers, code, x.profile)),
      rotate(owner.headers, group.id),
      rotate(owner.headers, group.id),
    ]
    const res = await Promise.all(ops)
    for (const r of res) expect([200, 404, 409]).toContain(r.status)
    expect((await rows(group.id)).length).toBeLessThanOrEqual(MAX_GROUP_MEMBERS)
  })

  it('sin el Premium del dueño nadie entra ni cambia el enlace, y quien está sigue leyendo', async () => {
    const { owner, group, code } = await newGroup()
    const m = await newMember(false, 'Antes')
    await join(m.headers, code, m.profile)
    await lapse(owner.id)
    const n = await newMember(false, 'Tarde')
    expect(await status(join(n.headers, code, n.profile))).toBe(403)
    const g = (await (await get(owner.headers, owner.profile)).json()) as { group: GroupView }
    expect(g.group.paused).toBe(true)
    expect(g.group.invite).toBeNull()
    expect(await status(rotate(owner.headers, group.id))).toBe(403)
    expect(await status(get(m.headers, m.profile))).toBe(200)
    // Sin pistas: el 404 de un código que no existe es igual al de un personaje ajeno
    const u = await join(n.headers, 'AAAAAAAAAAAAAAAA', n.profile)
    const w = await join(n.headers, code, randomUUID())
    expect(u.status).toBe(404)
    expect(w.status).toBe(404)
    expect(await u.json()).toEqual(await w.json())
    expect(u.headers.get('cache-control')).toBe('private, no-store')
  })

  it('con el límite de peticiones gastado, cada ruta da 429 sin cambiar nada', async () => {
    const { owner, group, code } = await newGroup()
    const m = await newMember(false, 'Lim')
    await payload.db.drizzle.insert(memberRateLimit).values({
      id: randomUUID(),
      key: `progress:${m.id}`,
      count: SHARED_LIMIT.max,
      lastRequest: NOW + 59_000,
    })
    expect(await status(join(m.headers, code, m.profile))).toBe(429)
    expect((await rows(group.id)).length).toBe(1)
    await payload.db.drizzle
      .update(memberRateLimit)
      .set({ count: SHARED_LIMIT.max, lastRequest: NOW + 59_000 })
      .where(eq(memberRateLimit.key, `progress:${owner.id}`))
    expect(await status(destroy(owner.headers, group.id))).toBe(429)
    expect(await status(rotate(owner.headers, group.id))).toBe(429)
    expect((await rows(group.id)).length).toBe(1)
  })

  it('un cuerpo con claves de más, listas, sin JSON, demasiado grande o sin UUID se rechaza', async () => {
    const { code } = await newGroup()
    const m = await newMember(false, 'Body')
    const send = (body: unknown, ct = 'application/json') => {
      const h = new Headers(m.headers)
      h.set('origin', ORIGIN)
      h.set('content-type', ct)
      return handleGroupJoin(
        new Request(`${ORIGIN}/x`, {
          method: 'POST',
          headers: h,
          body: typeof body === 'string' ? body : JSON.stringify(body),
        }),
        code,
        deps(),
      )
    }
    expect(await status(send({ profile: m.profile, extra: 1 }))).toBe(400)
    expect(await status(send([m.profile]))).toBe(400)
    expect(await status(send({ profile: m.profile }, 'text/plain'))).toBe(415)
    expect(await status(send({ profile: 'x'.repeat(5000) }))).toBe(413)
    expect(await status(send({ profile: [m.profile] }))).toBe(400)
    expect(await status(send('{bad'))).toBe(400)
  })

  it('el código caducado da 410 y, tras cambiar el enlace, el viejo da 404', async () => {
    const { owner, group, code } = await newGroup()
    const n = await newMember(false, 'Exp')
    clock = NOW + 8 * DAY
    expect(await status(join(n.headers, code, n.profile))).toBe(410)
    clock = NOW
    const r = await rotate(owner.headers, group.id)
    expect(r.status).toBe(200)
    expect(await status(join(n.headers, code, n.profile))).toBe(404)
  })

  it('la exportación de un miembro solo trae lo suyo y borrar al dueño borra el grupo', async () => {
    const { owner, group, code } = await newGroup()
    const m = await newMember(false, 'Casc')
    await join(m.headers, code, m.profile)
    const { exportAccountData } = await import('@/lib/members/account-data')
    const exp = await exportAccountData(payload.db.drizzle, m.id, new Date(NOW))
    expect(exp!.groups).toHaveLength(1)
    expect(JSON.stringify(exp)).not.toContain(code)
    expect(JSON.stringify(exp)).not.toContain(owner.profile)
    await payload.db.drizzle.delete(member).where(eq(member.id, owner.id))
    expect((await rows(group.id)).length).toBe(0)
    expect(
      await payload.db.drizzle.select().from(memberGroup).where(eq(memberGroup.id, group.id)),
    ).toEqual([])
  })
})

import { randomUUID } from 'node:crypto'

import { and, eq, inArray } from '@payloadcms/db-postgres/drizzle'
import { testUtils } from 'better-auth/plugins'
import type { Payload } from 'payload'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest'

import { POST as CREATE, GET as LIST } from '@/app/(frontend)/api/grupos/route'
import { createMemberAuth } from '@/lib/members/auth'
import {
  INVITE_TTL_MS,
  MAX_GROUP_MEMBERS,
  readInvitation,
  type ChecklistInfo,
  type GroupView,
} from '@/lib/members/groups'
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
  memberProgress,
  memberRateLimit,
} from '@/lib/members/schema'

import { startPayload } from './payload'

// PREM-7. Los grupos de checklist por sus manejadores contra un Postgres de verdad, con sesiones
// reales (plugin de pruebas de Better Auth). La checklist de Payload la da `checklistOf`.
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

const step = (profileId: string, key: string, done: boolean, removed = false, kind = 'step') =>
  payload.db.drizzle.insert(memberProgress).values({
    profileId,
    kind: kind as 'step',
    key,
    value: kind === 'step' ? { done } : { o: 'done' },
    at: NOW - 1000,
    removed,
  })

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

describe('las guardas de /api/grupos', () => {
  it('con las cuentas apagadas responde 404 sin caché, en lectura y en escritura', async () => {
    const m = await newMember(true)
    delete process.env.MEMBERS_ENABLED
    for (const response of [await get(m.headers, m.profile), await create(m.headers, m.profile)]) {
      expect(response.status).toBe(404)
      expect(response.headers.get('cache-control')).toBe('private, no-store')
    }
  })

  it('sin sesión responde 401 sin caché', async () => {
    const response = await get(new Headers(), randomUUID())
    expect(response.status).toBe(401)
    expect(response.headers.get('cache-control')).toBe('private, no-store')
    expect((await create(new Headers(), randomUUID())).status).toBe(401)
  })

  it('con el límite compartido agotado responde 429 con Retry-After', async () => {
    const m = await newMember(true)
    await payload.db.drizzle.insert(memberRateLimit).values({
      id: randomUUID(),
      key: `progress:${m.id}`,
      count: SHARED_LIMIT.max,
      lastRequest: NOW + 59_000,
    })
    const response = await get(m.headers, m.profile)
    expect(response.status).toBe(429)
    expect(response.headers.get('cache-control')).toBe('private, no-store')
    expect(Number(response.headers.get('retry-after'))).toBeGreaterThan(0)
  })

  it('una escritura sin el Origin del sitio responde 403, antes que la sesión', async () => {
    const m = await newMember(true)
    const wrong = new Request(`${ORIGIN}/api/grupos`, {
      ...json(m.headers, 'POST', { checklist: CHECKLIST, profile: m.profile }, 'https://otro.test'),
    })
    expect((await handleGroupsCreate(wrong, deps())).status).toBe(403)
    const none = new Request(`${ORIGIN}/api/grupos`, {
      ...json(new Headers(), 'POST', { checklist: CHECKLIST, profile: m.profile }, null),
    })
    expect((await handleGroupsCreate(none, deps())).status).toBe(403)
    expect(
      await payload.db.drizzle
        .select()
        .from(memberGroup)
        .where(eq(memberGroup.ownerMemberId, m.id)),
    ).toEqual([])
  })

  it('las rutas de Next responden 404 sin MEMBERS_ENABLED', async () => {
    delete process.env.MEMBERS_ENABLED
    expect((await LIST(new Request(`${ORIGIN}/api/grupos`))).status).toBe(404)
    expect((await CREATE(new Request(`${ORIGIN}/api/grupos`, { method: 'POST' }))).status).toBe(404)
  })
})

describe('GET /api/grupos', () => {
  it.each([
    ['sin checklist', `?profile=${randomUUID()}`],
    ['checklist que no es un entero positivo', `?checklist=0&profile=${randomUUID()}`],
    ['checklist con letras', `?checklist=abc&profile=${randomUUID()}`],
    ['sin personaje', `?checklist=${CHECKLIST}`],
    ['personaje que no es un uuid', `?checklist=${CHECKLIST}&profile=nope`],
  ])('con parámetros malos (%s) responde 400 bad_request', async (_name, query) => {
    const m = await newMember(true)
    const response = await handleGroupsGet(
      new Request(`${ORIGIN}/api/grupos${query}`, { headers: m.headers }),
      deps(),
    )
    expect(response.status).toBe(400)
    expect(await response.json()).toEqual({ error: 'bad_request' })
    expect(response.headers.get('cache-control')).toBe('private, no-store')
  })

  it('un personaje que no es del miembro responde 404 not_found, también uno que no existe', async () => {
    const a = await newMember(true)
    const b = await newMember(true)
    for (const profile of [b.profile, randomUUID()]) {
      const response = await get(a.headers, profile)
      expect(response.status).toBe(404)
      expect(await response.json()).toEqual({ error: 'not_found' })
    }
  })

  it('sin grupo devuelve group null y si el miembro es Premium', async () => {
    const free = await newMember(false)
    const premium = await newMember(true)
    expect(await (await get(free.headers, free.profile)).json()).toEqual({
      premium: false,
      group: null,
    })
    expect(await (await get(premium.headers, premium.profile)).json()).toEqual({
      premium: true,
      group: null,
    })
  })

  it('el dueño ve el grupo con su enlace y cada miembro con cara, nombre y marca de «tú»', async () => {
    const { owner, group, code } = await newGroup()
    const guest = await newMember(false, 'Invitado')
    expect((await join(guest.headers, code, guest.profile)).status).toBe(200)

    const response = await get(owner.headers, owner.profile)
    expect(response.status).toBe(200)
    expect(response.headers.get('cache-control')).toBe('private, no-store')
    const body = (await response.json()) as { premium: boolean; group: GroupView }
    expect(body.premium).toBe(true)
    expect(body.group).toEqual({
      id: group.id,
      owner: true,
      paused: false,
      max: 8,
      members: [
        {
          profile: owner.profile,
          name: 'Dueña',
          head: '/img/game/cabezas/feca-mujer.webp',
          owner: true,
          you: true,
          done: [],
        },
        {
          profile: guest.profile,
          name: 'Invitado',
          head: '/img/game/cabezas/feca-mujer.webp',
          owner: false,
          you: false,
          done: [],
        },
      ],
      invite: { code, expiresAt: new Date(NOW + INVITE_TTL_MS).toISOString() },
    })
  })

  it('un miembro ve el grupo sin el enlace y el dueño sigue primero aunque entró después', async () => {
    const { owner, group, code } = await newGroup()
    const guest = await newMember(false, 'Invitado')
    await join(guest.headers, code, guest.profile)
    // El dueño «entró» después que el invitado: el orden es dueño primero, no por fecha.
    await payload.db.drizzle
      .update(memberGroupMember)
      .set({ joinedAt: new Date(Date.now() + 60_000) })
      .where(eq(memberGroupMember.profileId, owner.profile))

    const body = (await (await get(guest.headers, guest.profile)).json()) as {
      premium: boolean
      group: GroupView
    }
    expect(body.premium).toBe(false)
    expect(body.group.id).toBe(group.id)
    expect(body.group.owner).toBe(false)
    expect(body.group.invite).toBeNull()
    expect(body.group.members.map((m) => [m.name, m.owner, m.you])).toEqual([
      ['Dueña', true, false],
      ['Invitado', false, true],
    ])
  })

  it('done lista solo los pasos de esa checklist hechos: no los borrados, ni a medias, ni otros tipos', async () => {
    const { owner, code } = await newGroup()
    const guest = await newMember(false, 'Invitado')
    await join(guest.headers, code, guest.profile)
    await step(owner.profile, 'paso-a', true)
    await step(owner.profile, 'paso-b', false)
    await step(owner.profile, 'paso-c', true, true)
    await step(owner.profile, 'de-otra-checklist', true)
    await step(guest.profile, 'paso-c', true)
    await step(guest.profile, 'paso-a', true)
    // Una misión con la misma clave que un paso no es un paso.
    await step(guest.profile, 'paso-b', true, false, 'quest')

    const body = (await (await get(owner.headers, owner.profile)).json()) as { group: GroupView }
    expect(body.group.members.map((m) => [m.name, m.done])).toEqual([
      ['Dueña', ['paso-a']],
      ['Invitado', ['paso-a', 'paso-c']],
    ])
  })

  it('si el dueño pierde Premium el grupo sigue, en pausa y sin enlace', async () => {
    const { owner, group } = await newGroup()
    await lapse(owner.id)
    const body = (await (await get(owner.headers, owner.profile)).json()) as {
      premium: boolean
      group: GroupView
    }
    expect(body.premium).toBe(false)
    expect(body.group).toMatchObject({ id: group.id, owner: true, paused: true, invite: null })
    expect(body.group.members).toHaveLength(1)
  })

  it('el grupo es del personaje: otro personaje del miembro, u otra checklist, no lo ven', async () => {
    const { owner } = await newGroup()
    const other = await secondProfile(owner.id)
    expect(await (await get(owner.headers, other)).json()).toEqual({ premium: true, group: null })
    expect(await (await get(owner.headers, owner.profile, OTHER_CHECKLIST)).json()).toEqual({
      premium: true,
      group: null,
    })
  })
})

describe('POST /api/grupos', () => {
  it('crea el grupo con el dueño dentro y un enlace de 16 caracteres que dura 7 días', async () => {
    const owner = await newMember(true, 'Dueña')
    const response = await create(owner.headers, owner.profile)
    expect(response.status).toBe(201)
    expect(response.headers.get('cache-control')).toBe('private, no-store')
    const body = (await response.json()) as { premium: boolean; group: GroupView }
    expect(body.premium).toBe(true)
    expect(body.group).toMatchObject({ owner: true, paused: false, max: 8 })
    expect(body.group.members).toEqual([
      {
        profile: owner.profile,
        name: 'Dueña',
        head: '/img/game/cabezas/feca-mujer.webp',
        owner: true,
        you: true,
        done: [],
      },
    ])
    expect(body.group.invite!.code).toMatch(/^[A-Za-z0-9_-]{16}$/)
    expect(body.group.invite!.expiresAt).toBe(new Date(NOW + 7 * DAY).toISOString())

    const [stored] = await payload.db.drizzle
      .select()
      .from(memberGroup)
      .where(eq(memberGroup.id, body.group.id))
    expect(stored).toMatchObject({
      checklistId: CHECKLIST,
      ownerMemberId: owner.id,
      ownerProfileId: owner.profile,
      inviteCode: body.group.invite!.code,
    })
    expect(await rows(body.group.id)).toMatchObject([
      { profileId: owner.profile, memberId: owner.id, checklistId: CHECKLIST },
    ])
  })

  it('sin Premium responde 403 premium_required y no crea nada', async () => {
    const free = await newMember(false)
    const response = await create(free.headers, free.profile)
    expect(response.status).toBe(403)
    expect(await response.json()).toEqual({ error: 'premium_required' })
    expect(
      await payload.db.drizzle
        .select()
        .from(memberGroup)
        .where(eq(memberGroup.ownerMemberId, free.id)),
    ).toEqual([])
  })

  it('con un personaje de solo lectura (cuenta sin Premium, su segundo personaje) responde 403 profile_read_only', async () => {
    const free = await newMember(false)
    const second = await secondProfile(free.id)
    const response = await create(free.headers, second)
    expect(response.status).toBe(403)
    expect(await response.json()).toEqual({ error: 'profile_read_only' })
  })

  it('un personaje ajeno o inexistente responde 404; una checklist que no existe, 404', async () => {
    const a = await newMember(true)
    const b = await newMember(true)
    expect((await create(a.headers, b.profile)).status).toBe(404)
    expect((await create(a.headers, randomUUID())).status).toBe(404)
    const unknown = await create(a.headers, a.profile, 999_999_999)
    expect(unknown.status).toBe(404)
    expect(await unknown.json()).toEqual({ error: 'not_found' })
  })

  it('el mismo personaje en la misma checklist responde 409 already_in_group; en otra, no', async () => {
    const owner = await newMember(true)
    expect((await create(owner.headers, owner.profile)).status).toBe(201)
    const again = await create(owner.headers, owner.profile)
    expect(again.status).toBe(409)
    expect(await again.json()).toEqual({ error: 'already_in_group' })
    expect((await create(owner.headers, owner.profile, OTHER_CHECKLIST)).status).toBe(201)
    expect(
      await payload.db.drizzle
        .select()
        .from(memberGroup)
        .where(eq(memberGroup.ownerMemberId, owner.id)),
    ).toHaveLength(2)
  })

  it('dos altas a la vez del mismo personaje dejan un solo grupo', async () => {
    const owner = await newMember(true)
    const statuses = (
      await Promise.all([
        create(owner.headers, owner.profile),
        create(owner.headers, owner.profile),
      ])
    ).map((response) => response.status)
    expect(statuses.sort()).toEqual([201, 409])
    expect(
      await payload.db.drizzle
        .select()
        .from(memberGroup)
        .where(eq(memberGroup.ownerMemberId, owner.id)),
    ).toHaveLength(1)
  })

  it.each([
    ['sin cuerpo', undefined, 415],
    ['con un campo de más', { checklist: CHECKLIST, profile: randomUUID(), extra: 1 }, 400],
    ['con la checklist que no es un número', { checklist: 'x', profile: randomUUID() }, 400],
    ['con el personaje que no es un uuid', { checklist: CHECKLIST, profile: 'x' }, 400],
    ['con un arreglo', [], 400],
  ])('%s responde %i', async (_name, body, status) => {
    const m = await newMember(true)
    const request =
      body === undefined
        ? new Request(`${ORIGIN}/api/grupos`, json(m.headers, 'POST'))
        : new Request(`${ORIGIN}/api/grupos`, json(m.headers, 'POST', body))
    const response = await handleGroupsCreate(request, deps())
    expect(response.status).toBe(status)
    if (status === 400) expect(await response.json()).toEqual({ error: 'bad_request' })
  })
})

describe('POST /api/grupos/<id>/enlace', () => {
  it('«Cambiar el enlace» pone otro código y 7 días desde ahora; el viejo deja de servir', async () => {
    const { owner, group, code } = await newGroup()
    clock = NOW + 3 * DAY
    const response = await rotate(owner.headers, group.id)
    expect(response.status).toBe(200)
    expect(response.headers.get('cache-control')).toBe('private, no-store')
    const { invite } = (await response.json()) as { invite: { code: string; expiresAt: string } }
    expect(invite.code).toMatch(/^[A-Za-z0-9_-]{16}$/)
    expect(invite.code).not.toBe(code)
    expect(invite.expiresAt).toBe(new Date(NOW + 10 * DAY).toISOString())

    const guest = await newMember(false)
    expect((await join(guest.headers, code, guest.profile)).status).toBe(404)
    expect((await join(guest.headers, invite.code, guest.profile)).status).toBe(200)
    const [stored] = await payload.db.drizzle
      .select()
      .from(memberGroup)
      .where(eq(memberGroup.id, group.id))
    expect(stored!.inviteCode).toBe(invite.code)
  })

  it('un enlace caducado vuelve a servir al cambiarlo', async () => {
    const { owner, group, code } = await newGroup()
    clock = NOW + 8 * DAY
    const guest = await newMember(false)
    expect((await join(guest.headers, code, guest.profile)).status).toBe(410)
    const { invite } = (await (await rotate(owner.headers, group.id)).json()) as {
      invite: { code: string }
    }
    expect((await join(guest.headers, invite.code, guest.profile)).status).toBe(200)
  })

  it('quien no es el dueño, un id que no es uuid o uno que no existe responde 404', async () => {
    const { group, code } = await newGroup()
    const guest = await newMember(true)
    await join(guest.headers, code, guest.profile)
    for (const id of [group.id, 'no-es-un-uuid', randomUUID()]) {
      const response = await rotate(guest.headers, id)
      expect(response.status).toBe(404)
      expect(await response.json()).toEqual({ error: 'not_found' })
    }
    const [stored] = await payload.db.drizzle
      .select()
      .from(memberGroup)
      .where(eq(memberGroup.id, group.id))
    expect(stored!.inviteCode).toBe(code)
  })

  it('con el Premium del dueño terminado responde 403 premium_required y no cambia el código', async () => {
    const { owner, group, code } = await newGroup()
    await lapse(owner.id)
    const response = await rotate(owner.headers, group.id)
    expect(response.status).toBe(403)
    expect(await response.json()).toEqual({ error: 'premium_required' })
    const [stored] = await payload.db.drizzle
      .select()
      .from(memberGroup)
      .where(eq(memberGroup.id, group.id))
    expect(stored!.inviteCode).toBe(code)
  })
})

describe('DELETE /api/grupos/<id>', () => {
  it('el dueño borra el grupo y todas sus filas: 204', async () => {
    const { owner, group, code } = await newGroup()
    const guest = await newMember(false)
    await join(guest.headers, code, guest.profile)
    const response = await destroy(owner.headers, group.id)
    expect(response.status).toBe(204)
    expect(response.headers.get('cache-control')).toBe('private, no-store')
    expect(
      await payload.db.drizzle.select().from(memberGroup).where(eq(memberGroup.id, group.id)),
    ).toEqual([])
    expect(await rows(group.id)).toEqual([])
  })

  it('un miembro, un ajeno o un id que no existe responden 404 y el grupo sigue', async () => {
    const { group, code } = await newGroup()
    const guest = await newMember(false)
    await join(guest.headers, code, guest.profile)
    const stranger = await newMember(true)
    for (const [who, id] of [
      [guest, group.id],
      [stranger, group.id],
      [stranger, randomUUID()],
      [stranger, 'no-es-un-uuid'],
    ] as const) {
      const response = await destroy(who.headers, id)
      expect(response.status).toBe(404)
      expect(await response.json()).toEqual({ error: 'not_found' })
    }
    expect(await rows(group.id)).toHaveLength(2)
  })
})

describe('DELETE /api/grupos/<id>/miembros/<profile>', () => {
  it('el dueño saca a otro personaje: 204 y su fila desaparece', async () => {
    const { owner, group, code } = await newGroup()
    const guest = await newMember(false)
    await join(guest.headers, code, guest.profile)
    const response = await remove(owner.headers, group.id, guest.profile)
    expect(response.status).toBe(204)
    expect((await rows(group.id)).map((row) => row.profileId)).toEqual([owner.profile])
  })

  it('un miembro sale con su personaje: 204; el grupo y los demás siguen', async () => {
    const { owner, group, code } = await newGroup()
    const a = await newMember(false)
    const b = await newMember(false)
    await join(a.headers, code, a.profile)
    await join(b.headers, code, b.profile)
    expect((await remove(a.headers, group.id, a.profile)).status).toBe(204)
    expect((await rows(group.id)).map((row) => row.profileId).sort()).toEqual(
      [owner.profile, b.profile].sort(),
    )
    // Salió: puede volver con el mismo enlace.
    expect((await join(a.headers, code, a.profile)).status).toBe(200)
  })

  it('el dueño no sale con su personaje: 400 owner_cannot_leave y todo sigue', async () => {
    const { owner, group } = await newGroup()
    const response = await remove(owner.headers, group.id, owner.profile)
    expect(response.status).toBe(400)
    expect(await response.json()).toEqual({ error: 'owner_cannot_leave' })
    expect(await rows(group.id)).toHaveLength(1)
  })

  it('un miembro no saca a otro ni al dueño, un ajeno no saca a nadie, y lo que no existe: 404', async () => {
    const { owner, group, code } = await newGroup()
    const a = await newMember(false)
    const b = await newMember(false)
    await join(a.headers, code, a.profile)
    await join(b.headers, code, b.profile)
    const stranger = await newMember(true)
    for (const [who, profile] of [
      [a, b.profile],
      [a, owner.profile],
      [stranger, b.profile],
      [stranger, stranger.profile],
      [owner, randomUUID()],
      [owner, 'no-es-un-uuid'],
    ] as const) {
      const response = await remove(who.headers, group.id, profile)
      expect(response.status).toBe(404)
      expect(await response.json()).toEqual({ error: 'not_found' })
    }
    expect(await rows(group.id)).toHaveLength(3)
  })
})

describe('POST /api/grupos/invitacion/<código>', () => {
  it('una cuenta gratis entra con su personaje y recibe el slug de la checklist: 200', async () => {
    const { group, code } = await newGroup()
    const guest = await newMember(false, 'Invitado')
    const response = await join(guest.headers, code, guest.profile)
    expect(response.status).toBe(200)
    expect(response.headers.get('cache-control')).toBe('private, no-store')
    expect(await response.json()).toEqual({ slug: INFO.slug })
    expect(await rows(group.id)).toHaveLength(2)
    expect((await rows(group.id)).find((row) => row.profileId === guest.profile)).toMatchObject({
      memberId: guest.id,
      checklistId: CHECKLIST,
    })
  })

  it('un código que no existe, o que no tiene forma de código, responde 404', async () => {
    const guest = await newMember(false)
    for (const code of ['AAAAAAAAAAAAAAAA', 'corto', 'x'.repeat(40)]) {
      const response = await join(guest.headers, code, guest.profile)
      expect(response.status).toBe(404)
      expect(await response.json()).toEqual({ error: 'not_found' })
    }
  })

  it('el enlace dura 7 días: un milisegundo antes entra, en el instante exacto responde 410 expired', async () => {
    const { code } = await newGroup()
    const early = await newMember(false)
    const late = await newMember(false)
    clock = NOW + 7 * DAY - 1
    expect((await join(early.headers, code, early.profile)).status).toBe(200)
    clock = NOW + 7 * DAY
    const response = await join(late.headers, code, late.profile)
    expect(response.status).toBe(410)
    expect(await response.json()).toEqual({ error: 'expired' })
  })

  it('un grupo de 8 responde 409 full al noveno y no pasa de 8', async () => {
    const { group, code } = await newGroup()
    for (let i = 1; i < MAX_GROUP_MEMBERS; i++) {
      const guest = await newMember(false, `Invitado ${i}`)
      expect((await join(guest.headers, code, guest.profile)).status).toBe(200)
    }
    expect(await rows(group.id)).toHaveLength(8)
    const ninth = await newMember(false)
    const response = await join(ninth.headers, code, ninth.profile)
    expect(response.status).toBe(409)
    expect(await response.json()).toEqual({ error: 'full' })
    expect(await rows(group.id)).toHaveLength(8)
  })

  it('varias entradas a la vez con un hueco entran una sola', async () => {
    const { group, code } = await newGroup()
    for (let i = 1; i < MAX_GROUP_MEMBERS - 1; i++) {
      const guest = await newMember(false)
      await join(guest.headers, code, guest.profile)
    }
    expect(await rows(group.id)).toHaveLength(7)
    const racers = await Promise.all([newMember(false), newMember(false), newMember(false)])
    const statuses = (await Promise.all(racers.map((r) => join(r.headers, code, r.profile)))).map(
      (response) => response.status,
    )
    expect(statuses.filter((status) => status === 200)).toHaveLength(1)
    expect(statuses.filter((status) => status === 409)).toHaveLength(2)
    expect(await rows(group.id)).toHaveLength(8)
  })

  it('con el Premium del dueño terminado responde 403 paused y nadie nuevo entra', async () => {
    const { owner, group, code } = await newGroup()
    await lapse(owner.id)
    const guest = await newMember(false)
    const response = await join(guest.headers, code, guest.profile)
    expect(response.status).toBe(403)
    expect(await response.json()).toEqual({ error: 'paused' })
    expect(await rows(group.id)).toHaveLength(1)
  })

  it('una cuenta que ya está dentro, con cualquier personaje, responde 409 member', async () => {
    const { group, code } = await newGroup()
    const guest = await newMember(true, 'Primero')
    expect((await join(guest.headers, code, guest.profile)).status).toBe(200)
    const other = await createProfile(
      guest.id,
      { name: 'Otro', breedId: 3, gender: 'm', server: 'Dakal' },
      payload.db.drizzle,
    )
    if (!other.ok) throw new Error('No creó el personaje')
    for (const profile of [guest.profile, other.profile.id]) {
      const response = await join(guest.headers, code, profile)
      expect(response.status).toBe(409)
      expect(await response.json()).toEqual({ error: 'member' })
    }
    expect(await rows(group.id)).toHaveLength(2)
  })

  it('un personaje que ya está en otro grupo de la checklist responde 409 already_in_group', async () => {
    const first = await newGroup()
    const second = await newGroup()
    const guest = await newMember(false)
    expect((await join(guest.headers, first.code, guest.profile)).status).toBe(200)
    const response = await join(guest.headers, second.code, guest.profile)
    expect(response.status).toBe(409)
    expect(await response.json()).toEqual({ error: 'already_in_group' })
    expect(await rows(second.group.id)).toHaveLength(1)
  })

  it('con un personaje de solo lectura responde 403 profile_read_only', async () => {
    const { group, code } = await newGroup()
    const free = await newMember(false)
    const second = await secondProfile(free.id)
    const response = await join(free.headers, code, second)
    expect(response.status).toBe(403)
    expect(await response.json()).toEqual({ error: 'profile_read_only' })
    expect(await rows(group.id)).toHaveLength(1)
  })

  it('un personaje que no es del miembro responde 404 not_found', async () => {
    const { group, code } = await newGroup()
    const guest = await newMember(false)
    const other = await newMember(false)
    for (const profile of [other.profile, randomUUID()]) {
      const response = await join(guest.headers, code, profile)
      expect(response.status).toBe(404)
      expect(await response.json()).toEqual({ error: 'not_found' })
    }
    expect(await rows(group.id)).toHaveLength(1)
  })

  it('el mismo personaje puede estar en grupos de checklists distintas', async () => {
    const owner = await newMember(true)
    const other = await create(owner.headers, owner.profile, OTHER_CHECKLIST)
    const { group } = (await other.json()) as { group: GroupView }
    const { group: mine, code } = await newGroup()
    const guest = await newMember(false)
    expect((await join(guest.headers, code, guest.profile)).status).toBe(200)
    expect((await join(guest.headers, group.invite!.code, guest.profile)).status).toBe(200)
    expect(await rows(mine.id)).toHaveLength(2)
    expect(await rows(group.id)).toHaveLength(2)
  })

  it.each([
    ['sin cuerpo', undefined, 415],
    ['con un campo de más', { profile: randomUUID(), extra: true }, 400],
    ['con el personaje que no es un uuid', { profile: 'x' }, 400],
  ])('%s responde %i', async (_name, body, status) => {
    const { code } = await newGroup()
    const guest = await newMember(false)
    const request = new Request(
      `${ORIGIN}/api/grupos/invitacion/${code}`,
      body === undefined ? json(guest.headers, 'POST') : json(guest.headers, 'POST', body),
    )
    expect((await handleGroupJoin(request, code, deps())).status).toBe(status)
  })
})

describe('lo que lee la página /grupo/<código>', () => {
  it('lleva al dueño, las caras y el estado del enlace para quien mira', async () => {
    const { owner, code } = await newGroup()
    const db = payload.db.drizzle
    const now = new Date(NOW)
    const guest = await newMember(false, 'Invitado')

    const open = await readInvitation(db, code, [], now)
    expect(open).toMatchObject({
      checklistId: CHECKLIST,
      owner: { name: 'Dueña', head: '/img/game/cabezas/feca-mujer.webp' },
      count: 1,
      max: 8,
      state: 'open',
      joinedAs: null,
    })
    await join(guest.headers, code, guest.profile)
    expect((await readInvitation(db, code, [guest.profile], now))?.state).toBe('member')
    expect((await readInvitation(db, code, [guest.profile], now))?.joinedAs).toBe('Invitado')
    expect((await readInvitation(db, code, [], now))?.faces.map((face) => face.name)).toEqual([
      'Dueña',
      'Invitado',
    ])

    expect((await readInvitation(db, code, [], new Date(NOW + 7 * DAY)))?.state).toBe('expired')
    await lapse(owner.id)
    expect((await readInvitation(db, code, [], now))?.state).toBe('paused')
    expect(await readInvitation(db, 'AAAAAAAAAAAAAAAA', [], now)).toBeNull()
  })

  it('un grupo de 8 está lleno para quien no está dentro', async () => {
    const { code } = await newGroup()
    for (let i = 1; i < MAX_GROUP_MEMBERS; i++) {
      const guest = await newMember(false)
      await join(guest.headers, code, guest.profile)
    }
    const invitation = await readInvitation(payload.db.drizzle, code, [], new Date(NOW))
    expect(invitation).toMatchObject({ count: 8, state: 'full' })
  })
})

describe('lo que se borra con la cuenta o el personaje', () => {
  it('borrar la cuenta del dueño borra el grupo y todas sus filas', async () => {
    const { owner, group, code } = await newGroup()
    const guest = await newMember(false)
    await join(guest.headers, code, guest.profile)
    await payload.db.drizzle.delete(member).where(eq(member.id, owner.id))
    expect(
      await payload.db.drizzle.select().from(memberGroup).where(eq(memberGroup.id, group.id)),
    ).toEqual([])
    expect(await rows(group.id)).toEqual([])
    // El invitado sigue: su cuenta y su personaje no se tocan.
    expect(
      await payload.db.drizzle
        .select()
        .from(memberProfile)
        .where(eq(memberProfile.id, guest.profile)),
    ).toHaveLength(1)
  })

  it('borrar el personaje del dueño borra el grupo', async () => {
    const { owner, group, code } = await newGroup()
    const guest = await newMember(false)
    await join(guest.headers, code, guest.profile)
    await payload.db.drizzle.delete(memberProfile).where(eq(memberProfile.id, owner.profile))
    expect(
      await payload.db.drizzle.select().from(memberGroup).where(eq(memberGroup.id, group.id)),
    ).toEqual([])
    expect(await rows(group.id)).toEqual([])
  })

  it('borrar el personaje o la cuenta de un miembro borra solo su fila', async () => {
    const { owner, group, code } = await newGroup()
    const a = await newMember(false)
    const b = await newMember(false)
    await join(a.headers, code, a.profile)
    await join(b.headers, code, b.profile)
    await payload.db.drizzle.delete(memberProfile).where(eq(memberProfile.id, a.profile))
    await payload.db.drizzle.delete(member).where(eq(member.id, b.id))
    expect((await rows(group.id)).map((row) => row.profileId)).toEqual([owner.profile])
    expect(
      await payload.db.drizzle.select().from(memberGroup).where(eq(memberGroup.id, group.id)),
    ).toHaveLength(1)
  })

  it('los índices únicos: una cuenta una vez por grupo y un personaje una vez por checklist', async () => {
    const { group } = await newGroup()
    const other = await newGroup()
    const guest = await newMember(true)
    const second = await createProfile(
      guest.id,
      { name: 'Dos', breedId: 4, server: 'Dakal' },
      payload.db.drizzle,
    )
    if (!second.ok) throw new Error('No creó el personaje')
    const db = payload.db.drizzle
    await db.insert(memberGroupMember).values({
      groupId: group.id,
      profileId: guest.profile,
      memberId: guest.id,
      checklistId: CHECKLIST,
    })
    await expect(
      db.insert(memberGroupMember).values({
        groupId: group.id,
        profileId: second.profile.id,
        memberId: guest.id,
        checklistId: CHECKLIST,
      }),
    ).rejects.toThrow()
    await expect(
      db.insert(memberGroupMember).values({
        groupId: other.group.id,
        profileId: guest.profile,
        memberId: guest.id,
        checklistId: CHECKLIST,
      }),
    ).rejects.toThrow()
    expect(
      await db
        .select()
        .from(memberGroupMember)
        .where(and(eq(memberGroupMember.memberId, guest.id))),
    ).toHaveLength(1)
  })
})

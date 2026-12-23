import { randomUUID } from 'node:crypto'

import { eq, inArray } from '@payloadcms/db-postgres/drizzle'
import { testUtils } from 'better-auth/plugins'
import type { Payload } from 'payload'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest'

import { getAccount } from '@/lib/members/account'
import { createMemberAuth } from '@/lib/members/auth'
import {
  PROFILE_LIMIT,
  createProfile,
  ensureDefaultProfile,
  renameProfile,
  writableProfileId,
} from '@/lib/members/profiles'
import {
  handleProfilePatch,
  handleProfilePost,
  type ProfilesDeps,
} from '@/lib/members/profiles-http'
import { handleProgressPost } from '@/lib/members/progress-http'
import {
  member,
  memberEntitlement,
  memberProfile,
  memberProgress,
  memberRateLimit,
} from '@/lib/members/schema'

import { startPayload } from './payload'

// PROG-9 (S15). Un personaje por miembro: se renombra, y el servidor rechaza un segundo.
// Sesiones reales (plugin de pruebas de Better Auth); los manejadores reciben la base.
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

async function newMember() {
  const { test } = await auth.$context
  const id = randomUUID()
  const saved = await test.saveUser(
    test.createUser({ id, email: `personaje-${id}@torrentearcano.test`, name: 'Aventurera' }),
  )
  created.push(saved.id)
  // El alta no crea perfil: estas pruebas parten de un miembro con su personaje.
  await ensureDefaultProfile(saved.id, payload.db.drizzle)
  const headers = await test.getAuthHeaders({ userId: saved.id })
  return { id: saved.id, headers }
}

const deps = (): ProfilesDeps => ({
  auth,
  db: payload.db.drizzle,
  now: () => NOW,
  env: { BETTER_AUTH_SECRET: SECRET, BETTER_AUTH_URL: ORIGIN },
})

type Body = string | Record<string, unknown>
function request(
  method: 'PATCH' | 'POST',
  headers: Headers | undefined,
  body: Body,
  extra: Record<string, string | null> = {},
) {
  const h = new Headers(headers)
  h.set('content-type', 'application/json')
  h.set('origin', ORIGIN)
  for (const [name, value] of Object.entries(extra)) {
    if (value === null) h.delete(name)
    else h.set(name, value)
  }
  return new Request(`${ORIGIN}/api/personajes`, {
    method,
    headers: h,
    body: typeof body === 'string' ? body : JSON.stringify(body),
  })
}

const patch = (
  headers: Headers | undefined,
  id: string,
  body: Body,
  extra: Record<string, string | null> = {},
) => handleProfilePatch(request('PATCH', headers, body, extra), id, deps())
const post = (headers: Headers | undefined, body: Body = { name: 'Otro' }) =>
  handleProfilePost(request('POST', headers, body), deps())

/** Guarda un progreso sin nombrar personaje: va al principal, y lo crea si falta. */
function saveProgress(headers: Headers) {
  const h = new Headers(headers)
  h.set('content-type', 'application/json')
  h.set('origin', ORIGIN)
  const body = JSON.stringify({ entries: [{ kind: 'soul', key: '1', at: 10 }] })
  return handleProgressPost(
    new Request(`${ORIGIN}/api/progress`, { method: 'POST', headers: h, body }),
    deps(),
  )
}

async function profilesOf(memberId: string) {
  return payload.db.drizzle.select().from(memberProfile).where(eq(memberProfile.memberId, memberId))
}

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

describe('PATCH /api/personajes/[id]', () => {
  it('renombra el personaje propio y /api/me lo muestra', async () => {
    const { id, headers } = await newMember()
    const [profile] = await profilesOf(id)

    const response = await patch(headers, profile!.id, { name: '  Ayla la Sram  ' })

    expect(response.status).toBe(200)
    expect(response.headers.get('cache-control')).toBe('private, no-store')
    expect(await response.json()).toEqual({
      profile: {
        id: profile!.id,
        name: 'Ayla la Sram',
        isDefault: true,
        breedId: null,
        gender: null,
        server: null,
      },
    })
    const account = await getAccount(headers, { auth, db: payload.db.drizzle })
    expect(account.signedIn && account.profiles.map((p) => p.name)).toEqual(['Ayla la Sram'])
  })

  it('el de otro miembro da 404 y no cambia', async () => {
    const owner = await newMember()
    const intruder = await newMember()
    const [profile] = await profilesOf(owner.id)

    const response = await patch(intruder.headers, profile!.id, { name: 'Robado' })

    expect(response.status).toBe(404)
    expect((await profilesOf(owner.id))[0]!.name).toBe(profile!.name)
  })

  it('un id desconocido o que no es un UUID da 404', async () => {
    const { headers } = await newMember()
    expect((await patch(headers, randomUUID(), { name: 'X' })).status).toBe(404)
    expect((await patch(headers, 'no-es-uuid', { name: 'X' })).status).toBe(404)
  })

  it.each([
    ['vacío', { name: '' }],
    ['solo espacios', { name: '   ' }],
    ['de 41 caracteres', { name: 'a'.repeat(41) }],
    ['que no es texto', { name: 7 }],
    ['con caracteres de control', { name: 'Ayla\u0000' }],
    ['sin nombre', {}],
    ['solo invisible', { name: '\u200b' }],
    ['con anulación bidireccional', { name: 'abc\u202edef' }],
    ['con un campo desconocido', { name: 'Ayla', clase: 4 }],
    ['con una clase desconocida', { breedId: 19 }],
    ['con una clase que no es entero', { breedId: '4' }],
    ['con una clase decimal', { breedId: 4.5 }],
    ['con nombre válido y clase desconocida', { name: 'Ayla', breedId: 999 }],
  ])('rechaza un nombre %s con 400 y no cambia nada', async (_label, body) => {
    const { id, headers } = await newMember()
    const [before] = await profilesOf(id)

    const response = await patch(headers, before!.id, body)

    expect(response.status).toBe(400)
    expect((await profilesOf(id))[0]!.name).toBe(before!.name)
  })

  it('acepta 40 caracteres justos, también con acentos y emojis', async () => {
    const { id, headers } = await newMember()
    const [profile] = await profilesOf(id)
    const name = `${'ñ'.repeat(39)}🙂`
    expect((await patch(headers, profile!.id, { name })).status).toBe(200)
    expect((await profilesOf(id))[0]!.name).toBe(name)
  })

  it('rechaza una petición sin Origin o con otro, con 403', async () => {
    const { id, headers } = await newMember()
    const [profile] = await profilesOf(id)
    expect((await patch(headers, profile!.id, { name: 'X' }, { origin: null })).status).toBe(403)
    expect(
      (await patch(headers, profile!.id, { name: 'X' }, { origin: 'https://otro.example' })).status,
    ).toBe(403)
    expect((await profilesOf(id))[0]!.name).toBe(profile!.name)
  })

  it('sin sesión da 401, con cuentas apagadas 404, sin JSON 415, con JSON roto 400', async () => {
    const { id, headers } = await newMember()
    const [profile] = await profilesOf(id)

    expect((await patch(undefined, profile!.id, { name: 'X' })).status).toBe(401)
    expect(
      (await patch(headers, profile!.id, { name: 'X' }, { 'content-type': 'text/plain' })).status,
    ).toBe(415)
    expect((await patch(headers, profile!.id, '{no es json')).status).toBe(400)

    delete process.env.MEMBERS_ENABLED
    expect((await patch(headers, profile!.id, { name: 'X' })).status).toBe(404)
  })
})

describe('PATCH /api/personajes/[id] con clase (breedId)', () => {
  it('guarda una clase conocida y la devuelve, también en /api/me', async () => {
    const { id, headers } = await newMember()
    const [profile] = await profilesOf(id)

    const response = await patch(headers, profile!.id, { breedId: 4 })

    expect(response.status).toBe(200)
    expect(await response.json()).toEqual({
      profile: {
        id: profile!.id,
        name: profile!.name,
        isDefault: true,
        breedId: 4,
        gender: null,
        server: null,
      },
    })
    expect((await profilesOf(id))[0]!.breedId).toBe(4)
    const account = await getAccount(headers, { auth, db: payload.db.drizzle })
    expect(account.signedIn && account.profiles.map((p) => p.breedId)).toEqual([4])
  })

  it('solo la clase deja el nombre como estaba', async () => {
    const { id, headers } = await newMember()
    const [profile] = await profilesOf(id)
    await patch(headers, profile!.id, { name: 'Ayla' })

    await patch(headers, profile!.id, { breedId: 20 })

    expect((await profilesOf(id))[0]).toMatchObject({ name: 'Ayla', breedId: 20 })
  })

  it('solo el nombre deja la clase como estaba', async () => {
    const { id, headers } = await newMember()
    const [profile] = await profilesOf(id)
    await patch(headers, profile!.id, { breedId: 8 })

    await patch(headers, profile!.id, { name: 'Ayla' })

    expect((await profilesOf(id))[0]).toMatchObject({ name: 'Ayla', breedId: 8 })
  })

  it('nombre y clase a la vez se guardan juntos', async () => {
    const { id, headers } = await newMember()
    const [profile] = await profilesOf(id)

    const response = await patch(headers, profile!.id, { name: 'Ayla', breedId: 12 })

    expect(response.status).toBe(200)
    expect((await profilesOf(id))[0]).toMatchObject({ name: 'Ayla', breedId: 12 })
  })

  it('null quita la clase', async () => {
    const { id, headers } = await newMember()
    const [profile] = await profilesOf(id)
    await patch(headers, profile!.id, { breedId: 3 })

    const response = await patch(headers, profile!.id, { breedId: null })

    expect(response.status).toBe(200)
    expect((await response.json()).profile.breedId).toBeNull()
    expect((await profilesOf(id))[0]!.breedId).toBeNull()
  })

  it('una clase desconocida da 400 invalid_breed y no cambia nada', async () => {
    const { id, headers } = await newMember()
    const [profile] = await profilesOf(id)
    await patch(headers, profile!.id, { breedId: 3 })

    const response = await patch(headers, profile!.id, { breedId: 999 })

    expect(response.status).toBe(400)
    expect(await response.json()).toEqual({ error: 'invalid_breed' })
    expect((await profilesOf(id))[0]!.breedId).toBe(3)
  })

  it('con el personaje de otro miembro da 404 y no toca la clase', async () => {
    const owner = await newMember()
    const intruder = await newMember()
    const [profile] = await profilesOf(owner.id)

    const response = await patch(intruder.headers, profile!.id, { breedId: 5 })

    expect(response.status).toBe(404)
    expect((await profilesOf(owner.id))[0]!.breedId).toBeNull()
  })
})

describe('PATCH /api/personajes/[id] con sexo y servidor (S1, S2)', () => {
  it('guarda sexo y servidor, los devuelve y /api/me los muestra', async () => {
    const { id, headers } = await newMember()
    const [profile] = await profilesOf(id)

    const response = await patch(headers, profile!.id, {
      name: 'Aria',
      breedId: 21,
      gender: 'f',
      server: 'Hell Mina',
    })

    expect(response.status).toBe(200)
    expect(await response.json()).toEqual({
      profile: {
        id: profile!.id,
        name: 'Aria',
        isDefault: true,
        breedId: 21,
        gender: 'f',
        server: 'Hell Mina',
      },
    })
    const account = await getAccount(headers, { auth, db: payload.db.drizzle })
    expect(account.signedIn && account.profiles[0]).toMatchObject({
      gender: 'f',
      server: 'Hell Mina',
    })
  })

  it('solo el sexo o solo el servidor dejan lo demás como estaba', async () => {
    const { id, headers } = await newMember()
    const [profile] = await profilesOf(id)
    await patch(headers, profile!.id, { name: 'Aria', breedId: 4, gender: 'm', server: 'Dakal' })

    expect((await patch(headers, profile!.id, { gender: 'f' })).status).toBe(200)
    expect((await patch(headers, profile!.id, { server: 'Brial' })).status).toBe(200)

    expect((await profilesOf(id))[0]).toMatchObject({
      name: 'Aria',
      breedId: 4,
      gender: 'f',
      server: 'Brial',
    })
  })

  it('null quita el sexo y el servidor', async () => {
    const { id, headers } = await newMember()
    const [profile] = await profilesOf(id)
    await patch(headers, profile!.id, { gender: 'm', server: 'Dakal' })

    expect((await patch(headers, profile!.id, { gender: null, server: null })).status).toBe(200)

    expect((await profilesOf(id))[0]).toMatchObject({ gender: null, server: null })
  })

  for (const [label, body, error] of [
    ['un sexo desconocido', { gender: 'x' }, 'invalid_gender'],
    ['un sexo en mayúscula', { gender: 'F' }, 'invalid_gender'],
    ['un servidor desconocido', { server: 'Otro' }, 'invalid_server'],
    ['un servidor en minúsculas', { server: 'dakal' }, 'invalid_server'],
    ['un servidor que no es texto', { server: 3 }, 'invalid_server'],
  ] as const) {
    it(`rechaza ${label} con 400 ${error} y no cambia nada`, async () => {
      const { id, headers } = await newMember()
      const [profile] = await profilesOf(id)
      await patch(headers, profile!.id, { gender: 'm', server: 'Dakal' })

      const response = await patch(headers, profile!.id, { name: 'Nuevo', ...body })

      expect(response.status).toBe(400)
      expect(await response.json()).toEqual({ error })
      expect((await profilesOf(id))[0]).toMatchObject({
        name: profile!.name,
        gender: 'm',
        server: 'Dakal',
      })
    })
  }
})

describe('renameProfile', () => {
  it('lleva la propiedad en el WHERE: con un miembro ajeno no toca la fila', async () => {
    const owner = await newMember()
    const other = await newMember()
    const [profile] = await profilesOf(owner.id)

    const result = await renameProfile(
      other.id,
      profile!.id,
      { name: 'Robado' },
      payload.db.drizzle,
    )

    expect(result).toBeNull()
    expect((await profilesOf(owner.id))[0]!.name).toBe(profile!.name)
  })
})

describe('POST /api/personajes', () => {
  it('con un personaje ya creado se niega con 403 profile_limit y no crea otro', async () => {
    const { id, headers } = await newMember()
    await payload.db.drizzle
      .update(memberProfile)
      .set({ breedId: 9 })
      .where(eq(memberProfile.memberId, id))

    const response = await post(headers)

    expect(response.status).toBe(403)
    expect(await response.json()).toEqual({ error: 'profile_limit' })
    expect(await profilesOf(id)).toHaveLength(PROFILE_LIMIT)
  })

  it('el provisional sin clase (de guardar progreso antes) pasa a ser el personaje creado', async () => {
    const { id, headers } = await newMember()
    const [placeholder] = await profilesOf(id)

    const response = await post(headers, {
      name: 'Aria',
      server: 'Salar',
      gender: 'f',
      breedId: 21,
    })

    expect(response.status).toBe(201)
    const rows = await profilesOf(id)
    expect(rows).toHaveLength(1)
    expect(rows[0]).toMatchObject({
      id: placeholder!.id,
      name: 'Aria',
      server: 'Salar',
      gender: 'f',
      breedId: 21,
      isDefault: true,
    })
    expect((await post(headers, { name: 'Otra' })).status).toBe(403)
  })

  it('un miembro sin personajes crea el suyo, que queda como el principal', async () => {
    const { id, headers } = await newMember()
    await payload.db.drizzle.delete(memberProfile).where(eq(memberProfile.memberId, id))

    const response = await post(headers, { name: '  Ayla  ' })

    expect(response.status).toBe(201)
    const rows = await profilesOf(id)
    expect(rows).toHaveLength(1)
    expect(rows[0]).toMatchObject({ name: 'Ayla', isDefault: true })
    expect(await response.json()).toEqual({
      profile: {
        id: rows[0]!.id,
        name: 'Ayla',
        isDefault: true,
        breedId: null,
        gender: null,
        server: null,
      },
    })
  })

  it('dos creaciones a la vez de un miembro sin personajes dejan exactamente uno', async () => {
    const { id, headers } = await newMember()
    await payload.db.drizzle.delete(memberProfile).where(eq(memberProfile.memberId, id))

    const results = await Promise.all(
      Array.from({ length: 6 }, (_, n) => post(headers, { name: `Ayla ${n}` })),
    )

    expect(results.map((r) => r.status).sort()).toEqual([201, 403, 403, 403, 403, 403])
    expect(await profilesOf(id)).toHaveLength(1)
  })

  it('crear el personaje y guardar progreso a la vez: los dos bien, en el mismo personaje', async () => {
    // Varios miembros a la vez, para que las dos peticiones se crucen en órdenes distintos.
    const members = await Promise.all(Array.from({ length: 12 }, () => newMember()))
    for (const { id } of members) {
      await payload.db.drizzle.delete(memberProfile).where(eq(memberProfile.memberId, id))
    }

    const results = await Promise.all(
      members.map(async ({ id, headers }) => {
        const [creation, progress] = await Promise.all([
          post(headers, { name: 'Ayla', breedId: 4 }),
          saveProgress(headers),
        ])
        return { id, statuses: [creation.status, progress.status] }
      }),
    )

    expect(results.map((result) => result.statuses)).toEqual(members.map(() => [201, 200]))
    for (const { id } of results) {
      const rows = await profilesOf(id)
      expect(rows).toHaveLength(1)
      expect(rows[0]).toMatchObject({ name: 'Ayla', breedId: 4, isDefault: true })
      const saved = await payload.db.drizzle
        .select()
        .from(memberProgress)
        .where(eq(memberProgress.profileId, rows[0]!.id))
      expect(saved).toHaveLength(1)
    }
  })

  it('createProfile directo, a la vez, también respeta el límite', async () => {
    const { id } = await newMember()
    await payload.db.drizzle.delete(memberProfile).where(eq(memberProfile.memberId, id))

    const results = await Promise.all(
      Array.from({ length: 5 }, () => createProfile(id, { name: 'Ayla' }, payload.db.drizzle)),
    )

    expect(results.filter((r) => r.ok)).toHaveLength(1)
    expect(results.filter((r) => !r.ok).every((r) => !r.ok && r.error === 'profile_limit')).toBe(
      true,
    )
    expect(await profilesOf(id)).toHaveLength(1)
  })

  it('exige Origin, sesión y cuentas encendidas', async () => {
    const { headers } = await newMember()
    expect(
      (await handleProfilePost(request('POST', headers, { name: 'X' }, { origin: null }), deps()))
        .status,
    ).toBe(403)
    expect((await post(undefined)).status).toBe(401)
    delete process.env.MEMBERS_ENABLED
    expect((await post(headers)).status).toBe(404)
  })

  it('valida el nombre antes de mirar el límite', async () => {
    const { headers } = await newMember()
    expect((await post(headers, { name: '' })).status).toBe(400)
  })

  it('crea el personaje completo: nombre, clase, sexo y servidor (S3)', async () => {
    const { id, headers } = await newMember()
    await payload.db.drizzle.delete(memberProfile).where(eq(memberProfile.memberId, id))

    const response = await post(headers, {
      name: 'Aria',
      breedId: 4,
      gender: 'f',
      server: 'Tal Kasha',
    })

    expect(response.status).toBe(201)
    const rows = await profilesOf(id)
    expect(await response.json()).toEqual({
      profile: {
        id: rows[0]!.id,
        name: 'Aria',
        isDefault: true,
        breedId: 4,
        gender: 'f',
        server: 'Tal Kasha',
      },
    })
  })

  it('POST sin nombre o con un servidor desconocido da 400 y no crea nada', async () => {
    const { id, headers } = await newMember()
    await payload.db.drizzle.delete(memberProfile).where(eq(memberProfile.memberId, id))

    expect((await post(headers, { breedId: 4 })).status).toBe(400)
    const bad = await post(headers, { name: 'Aria', server: 'Otro' })
    expect(bad.status).toBe(400)
    expect(await bad.json()).toEqual({ error: 'invalid_server' })
    expect(await profilesOf(id)).toEqual([])
  })
})

// PREM-1a (S23). Premium crea hasta 99 personajes (SA-10). Al vencer, el primero que creó sigue
// funcionando y los demás quedan de solo lectura.
async function grant(
  memberId: string,
  values: Partial<typeof memberEntitlement.$inferInsert> = {},
) {
  await payload.db.drizzle.insert(memberEntitlement).values({
    memberId,
    source: 'manual',
    plan: 'beta',
    status: 'active',
    ...values,
  })
}

/** Un miembro Premium con su primer personaje y `extra` más, en orden de creación. */
async function premiumWith(extra: number) {
  const who = await newMember()
  await grant(who.id)
  const [first] = await profilesOf(who.id)
  const others: string[] = []
  for (let n = 0; n < extra; n++) {
    const response = await post(who.headers, { name: `Extra ${n}` })
    expect(response.status).toBe(201)
    others.push(((await response.json()) as { profile: { id: string } }).profile.id)
  }
  return { ...who, first: first!.id, others }
}

const lapse = (memberId: string) =>
  payload.db.drizzle
    .update(memberEntitlement)
    .set({ currentPeriodEnd: new Date(NOW - 1000) })
    .where(eq(memberEntitlement.memberId, memberId))

describe('personajes con Premium', () => {
  /** Rellena la cuenta hasta `total` personajes, directo en la base. */
  async function fillTo(memberId: string, total: number) {
    const missing = total - (await profilesOf(memberId)).length
    await payload.db.drizzle
      .insert(memberProfile)
      .values(Array.from({ length: missing }, (_, n) => ({ memberId, name: `Relleno ${n}` })))
  }

  it('Premium crea el personaje 99 y el siguiente da 403 premium_profile_limit', async () => {
    const { id, headers } = await premiumWith(0)
    await fillTo(id, 98)

    expect((await post(headers, { name: 'La 99' })).status).toBe(201)
    const response = await post(headers, { name: 'Una más' })

    expect(response.status).toBe(403)
    expect(await response.json()).toEqual({ error: 'premium_profile_limit' })
    expect(await profilesOf(id)).toHaveLength(99)
  })

  it('varias creaciones a la vez con un solo hueco crean una', async () => {
    const { id } = await premiumWith(0)
    await fillTo(id, 98)

    const results = await Promise.all(
      Array.from({ length: 8 }, (_, n) =>
        createProfile(id, { name: `Ayla ${n}` }, payload.db.drizzle, new Date(NOW)),
      ),
    )

    expect(results.filter((r) => r.ok)).toHaveLength(1)
    expect(results.filter((r) => !r.ok)).toEqual(
      Array.from({ length: 7 }, () => ({ ok: false, error: 'premium_profile_limit' })),
    )
    expect(await profilesOf(id)).toHaveLength(99)
  })

  it('quien ya pasa de 99 los conserva y los edita; solo no crea otro', async () => {
    const { id, headers, first } = await premiumWith(0)
    await fillTo(id, 120)

    expect((await post(headers, { name: 'Otra más' })).status).toBe(403)
    const other = (await profilesOf(id)).find((p) => p.id !== first)!
    expect((await patch(headers, other.id, { name: 'Sigue viva' })).status).toBe(200)
    expect(await profilesOf(id)).toHaveLength(120)
  })

  it('con 99, guardar progreso no crea otro y el provisional sin clase aún se completa', async () => {
    const { id, headers, first } = await premiumWith(0)
    await fillTo(id, 99)

    expect((await ensureDefaultProfile(id, payload.db.drizzle)).id).toBe(first)
    const response = await post(headers, { name: 'Ayla', breedId: 4 })

    expect(response.status).toBe(201)
    expect(((await response.json()) as { profile: { id: string } }).profile.id).toBe(first)
    expect(await profilesOf(id)).toHaveLength(99)
  })

  it('con más de 99 y Premium vencido la respuesta es la del límite gratis', async () => {
    const { id, headers } = await premiumWith(0)
    await fillTo(id, 100)
    await lapse(id)

    const response = await post(headers, { name: 'Otra más' })

    expect(response.status).toBe(403)
    expect(await response.json()).toEqual({ error: 'profile_limit' })
  })

  it('Premium crea varios personajes', async () => {
    const { id } = await premiumWith(12)

    expect(await profilesOf(id)).toHaveLength(13)
  })

  it('createProfile directo, a la vez, con Premium los crea todos', async () => {
    const { id } = await newMember()
    await grant(id)

    const results = await Promise.all(
      Array.from({ length: 5 }, (_, n) =>
        createProfile(id, { name: `Ayla ${n}` }, payload.db.drizzle, new Date(NOW)),
      ),
    )

    expect(results.every((r) => r.ok)).toBe(true)
    expect(await profilesOf(id)).toHaveLength(6)
    expect((await profilesOf(id)).filter((p) => p.isDefault)).toHaveLength(1)
  })

  it('Premium edita cualquiera de sus personajes', async () => {
    const { headers, others } = await premiumWith(2)

    const response = await patch(headers, others[1]!, { name: 'Segunda' })

    expect(response.status).toBe(200)
  })

  it('con Premium vencido no crea otro: 403 profile_limit', async () => {
    const { id, headers } = await premiumWith(2)
    await lapse(id)

    const response = await post(headers, { name: 'Otra más' })

    expect(response.status).toBe(403)
    expect(await response.json()).toEqual({ error: 'profile_limit' })
    expect(await profilesOf(id)).toHaveLength(3)
  })

  it('con Premium vencido el primero sigue editable y los demás dan 403 profile_read_only sin cambiar', async () => {
    const { id, headers, first, others } = await premiumWith(2)
    await lapse(id)

    const kept = await patch(headers, first, { name: 'Principal' })
    const locked = await patch(headers, others[0]!, { name: 'Bloqueada' })

    expect(kept.status).toBe(200)
    expect(locked.status).toBe(403)
    expect(await locked.json()).toEqual({ error: 'profile_read_only' })
    const rows = await profilesOf(id)
    expect(rows.find((p) => p.id === first)!.name).toBe('Principal')
    expect(rows.find((p) => p.id === others[0])!.name).toBe('Extra 0')
  })

  it('el primero es el más antiguo aunque otro sea el principal', async () => {
    const { id, headers, first, others } = await premiumWith(1)
    await payload.db.drizzle
      .update(memberProfile)
      .set({ isDefault: false })
      .where(eq(memberProfile.id, first))
    await payload.db.drizzle
      .update(memberProfile)
      .set({ isDefault: true })
      .where(eq(memberProfile.id, others[0]!))
    await lapse(id)

    expect((await patch(headers, first, { name: 'Sigue' })).status).toBe(200)
    expect((await patch(headers, others[0]!, { name: 'No' })).status).toBe(403)
  })

  it('al renovar Premium los demás vuelven a ser editables', async () => {
    const { id, headers, others } = await premiumWith(1)
    await lapse(id)
    expect((await patch(headers, others[0]!, { name: 'No' })).status).toBe(403)

    await grant(id)

    expect((await patch(headers, others[0]!, { name: 'Ya sí' })).status).toBe(200)
  })

  it('un personaje ajeno sigue dando 404, no 403', async () => {
    const owner = await premiumWith(1)
    await lapse(owner.id)
    const other = await newMember()

    expect((await patch(other.headers, owner.others[0]!, { name: 'X' })).status).toBe(404)
  })
})

describe('writableProfileId', () => {
  it('con Premium es null: todos se escriben', async () => {
    const { id } = await premiumWith(2)

    expect(await writableProfileId(id, true, payload.db.drizzle)).toBeNull()
  })

  it('sin Premium es el más antiguo, aunque otro sea el principal', async () => {
    const { id, first, others } = await premiumWith(2)
    await payload.db.drizzle
      .update(memberProfile)
      .set({ isDefault: false })
      .where(eq(memberProfile.id, first))
    await payload.db.drizzle
      .update(memberProfile)
      .set({ isDefault: true })
      .where(eq(memberProfile.id, others[1]!))

    expect(await writableProfileId(id, false, payload.db.drizzle)).toBe(first)
  })

  it('en un empate de created_at gana el principal', async () => {
    const { id, first, others } = await premiumWith(1)
    const tie = new Date(NOW)
    await payload.db.drizzle
      .update(memberProfile)
      .set({ createdAt: tie, isDefault: false })
      .where(eq(memberProfile.id, first))
    await payload.db.drizzle
      .update(memberProfile)
      .set({ createdAt: tie, isDefault: true })
      .where(eq(memberProfile.id, others[0]!))

    expect(await writableProfileId(id, false, payload.db.drizzle)).toBe(others[0])
  })
})

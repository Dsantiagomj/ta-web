import { randomUUID } from 'node:crypto'

import { sql } from '@payloadcms/db-postgres'
import { testUtils } from 'better-auth/plugins'
import type { Payload } from 'payload'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import { DEFAULT_PROFILE_NAME, createMemberAuth } from '@/lib/members/auth'

import { startPayload } from './payload'

// PROG-2: cada miembro tiene un perfil (el progreso es por perfil) y el primero nace con la
// cuenta. Se prueba creando miembros por la vía de Better Auth (el plugin de pruebas llama al
// adaptador interno, que dispara los mismos `databaseHooks` que un registro de verdad) y con
// SQL sobre la base migrada para las restricciones.
const SECRET = 'secreto-de-pruebas-de-integracion-de-miembros-0123456789'

let payload: Payload

function newAuth() {
  return createMemberAuth(payload.db.drizzle, {
    env: { BETTER_AUTH_SECRET: SECRET, BETTER_AUTH_URL: 'http://localhost:3000' },
    plugins: [testUtils()],
  })
}

type Row = Record<string, unknown>

async function rows(query: ReturnType<typeof sql>): Promise<Row[]> {
  const result = await payload.db.drizzle.execute(query)
  return result.rows as Row[]
}

// Miembros que crea este archivo; al final se borran y la cascada se lleva perfiles y progreso.
const created: string[] = []

async function newMember(auth = newAuth()) {
  const { test } = await auth.$context
  const id = randomUUID()
  created.push(id)
  const member = await test.saveUser(
    test.createUser({ id, email: `miembro-${id}@torrentearcano.test`, name: 'Miembro' }),
  )
  return { auth, test, member }
}

/** Un miembro por SQL, sin pasar por Better Auth: no tiene perfil por defecto. */
async function bareMember() {
  const id = randomUUID()
  created.push(id)
  await payload.db.drizzle.execute(sql`
    INSERT INTO member (id, name, email)
    VALUES (${id}, 'Miembro', ${`miembro-${id}@torrentearcano.test`})`)
  return id
}

async function profilesOf(memberId: string) {
  return rows(sql`
    SELECT id, name, is_default, breed_id, created_at IS NOT NULL AS dated
    FROM member_profile WHERE member_id = ${memberId} ORDER BY created_at`)
}

beforeAll(async () => {
  payload = await startPayload()
})

afterAll(async () => {
  for (const id of created) {
    await payload.db.drizzle.execute(sql`DELETE FROM member WHERE id = ${id}`)
  }
  await payload.destroy()
})

describe('perfil por defecto', () => {
  it('un miembro nuevo tiene exactamente un perfil, el principal', async () => {
    const { member } = await newMember()

    const profiles = await profilesOf(member.id)

    expect(profiles).toEqual([
      expect.objectContaining({
        name: DEFAULT_PROFILE_NAME,
        is_default: true,
        breed_id: null,
        dated: true,
      }),
    ])
    expect(DEFAULT_PROFILE_NAME).toBe('Principal')
  })

  it('cada miembro tiene el suyo', async () => {
    const first = await newMember()
    const second = await newMember(first.auth)

    const [one] = await profilesOf(first.member.id)
    const [two] = await profilesOf(second.member.id)

    expect(one!.id).not.toBe(two!.id)
  })

  it('borrar al miembro borra su perfil y su progreso', async () => {
    const { member, test } = await newMember()
    const [profile] = await profilesOf(member.id)
    await payload.db.drizzle.execute(sql`
      INSERT INTO member_progress (profile_id, kind, key, value, at)
      VALUES (${profile!.id}, 'quest', '1234', '{"done":true}'::jsonb, 1765000000000)`)

    await test.deleteUser(member.id)

    const left = await rows(sql`
      SELECT (SELECT count(*) FROM member_profile WHERE member_id = ${member.id})::int AS profiles,
             (SELECT count(*) FROM member_progress WHERE profile_id = ${profile!.id})::int AS progress`)
    expect(left).toEqual([{ profiles: 0, progress: 0 }])
  })
})

describe('member_profile', () => {
  it('solo un perfil por defecto por miembro, pero cualquier cantidad de los demás', async () => {
    const id = await bareMember()
    const insert = (name: string, isDefault: boolean) =>
      payload.db.drizzle.execute(sql`
        INSERT INTO member_profile (member_id, name, is_default)
        VALUES (${id}, ${name}, ${isDefault})`)

    await insert('Principal', true)
    await expect(insert('Otro por defecto', true)).rejects.toThrow()
    await insert('Segundo', false)
    await insert('Tercero', false)

    expect(await profilesOf(id)).toHaveLength(3)
  })

  it('dos miembros pueden tener cada uno su perfil por defecto', async () => {
    const [one, two] = [await bareMember(), await bareMember()]
    for (const id of [one, two]) {
      await payload.db.drizzle.execute(sql`
        INSERT INTO member_profile (member_id, name, is_default) VALUES (${id}, 'Principal', true)`)
    }
    expect(await profilesOf(one)).toHaveLength(1)
    expect(await profilesOf(two)).toHaveLength(1)
  })

  it('la clase es opcional y guarda el id de la raza de DofusDB', async () => {
    const id = await bareMember()
    await payload.db.drizzle.execute(sql`
      INSERT INTO member_profile (member_id, name, breed_id) VALUES (${id}, 'Cra', 9)`)
    await payload.db.drizzle.execute(sql`
      INSERT INTO member_profile (member_id, name) VALUES (${id}, 'Sin clase')`)

    const found = await rows(sql`
      SELECT name, breed_id, is_default FROM member_profile WHERE member_id = ${id} ORDER BY name`)

    expect(found).toEqual([
      { name: 'Cra', breed_id: 9, is_default: false },
      { name: 'Sin clase', breed_id: null, is_default: false },
    ])
  })

  it('no admite un perfil sin miembro ni sin nombre', async () => {
    const id = await bareMember()
    await expect(
      payload.db.drizzle.execute(sql`
        INSERT INTO member_profile (member_id, name) VALUES (${randomUUID()}, 'Huérfano')`),
    ).rejects.toThrow()
    await expect(
      payload.db.drizzle.execute(sql`INSERT INTO member_profile (member_id) VALUES (${id})`),
    ).rejects.toThrow()
  })
})

describe('member_progress', () => {
  async function profile() {
    const id = await bareMember()
    const [row] = await rows(sql`
      INSERT INTO member_profile (member_id, name) VALUES (${id}, 'Principal') RETURNING id`)
    return String(row!.id)
  }

  it('guarda una entrada por (perfil, tipo, clave), con removed en falso por defecto', async () => {
    const profileId = await profile()
    await payload.db.drizzle.execute(sql`
      INSERT INTO member_progress (profile_id, kind, key, value, at)
      VALUES (${profileId}, 'step', 'a1b2', '{"done":true}'::jsonb, 1765000000000)`)

    const [entry] = await rows(sql`
      SELECT kind, key, value, at, removed FROM member_progress WHERE profile_id = ${profileId}`)

    expect(entry).toEqual({
      kind: 'step',
      key: 'a1b2',
      value: { done: true },
      // bigint llega como texto desde pg
      at: '1765000000000',
      removed: false,
    })
    await expect(
      payload.db.drizzle.execute(sql`
        INSERT INTO member_progress (profile_id, kind, key, value, at)
        VALUES (${profileId}, 'step', 'a1b2', '{}'::jsonb, 1)`),
    ).rejects.toThrow()
    await payload.db.drizzle.execute(sql`
      INSERT INTO member_progress (profile_id, kind, key, value, at)
      VALUES (${profileId}, 'quest', 'a1b2', '{}'::jsonb, 1)`)
  })

  it.each(['quest', 'step', 'prereq', 'owned', 'soul'])('admite el tipo %s', async (kind) => {
    const profileId = await profile()
    await payload.db.drizzle.execute(sql`
      INSERT INTO member_progress (profile_id, kind, key, value, at)
      VALUES (${profileId}, ${kind}::member_progress_kind, 'k', 'null'::jsonb, 1)`)
  })

  it('rechaza un tipo desconocido, una entrada sin perfil y una sin hora', async () => {
    const profileId = await profile()
    await expect(
      payload.db.drizzle.execute(sql`
        INSERT INTO member_progress (profile_id, kind, key, value, at)
        VALUES (${profileId}, 'monster', 'k', '{}'::jsonb, 1)`),
    ).rejects.toThrow()
    await expect(
      payload.db.drizzle.execute(sql`
        INSERT INTO member_progress (profile_id, kind, key, value, at)
        VALUES (${randomUUID()}, 'quest', 'k', '{}'::jsonb, 1)`),
    ).rejects.toThrow()
    await expect(
      payload.db.drizzle.execute(sql`
        INSERT INTO member_progress (profile_id, kind, key, value)
        VALUES (${profileId}, 'quest', 'k', '{}'::jsonb)`),
    ).rejects.toThrow()
  })

  it('borrar el perfil borra su progreso', async () => {
    const profileId = await profile()
    await payload.db.drizzle.execute(sql`
      INSERT INTO member_progress (profile_id, kind, key, value, at)
      VALUES (${profileId}, 'owned', '15', '3'::jsonb, 1)`)

    await payload.db.drizzle.execute(sql`DELETE FROM member_profile WHERE id = ${profileId}`)

    const [left] = await rows(sql`
      SELECT count(*)::int AS n FROM member_progress WHERE profile_id = ${profileId}`)
    expect(left).toEqual({ n: 0 })
  })
})

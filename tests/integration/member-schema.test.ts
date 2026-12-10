import { randomUUID } from 'node:crypto'

import { sql } from '@payloadcms/db-postgres'
import { getAuthTables } from 'better-auth/db'
import type { Payload } from 'payload'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import { startPayload } from './payload'

// Las cuentas de miembros (Better Auth) viven en tablas propias con prefijo `member`, no en
// colecciones de Payload. Payload tiene que conocerlas (si no, el push de desarrollo propone
// borrarlas) y `pnpm migrate` tiene que crearlas en una base vacía.
const MEMBER_TABLES = [
  'member',
  'member_account',
  'member_profile',
  'member_progress',
  'member_rate_limit',
  'member_session',
  'member_verification',
]

type Row = Record<string, unknown>

let payload: Payload

async function rows(query: ReturnType<typeof sql>): Promise<Row[]> {
  const result = await payload.db.drizzle.execute(query)
  return result.rows as Row[]
}

beforeAll(async () => {
  payload = await startPayload()
})

afterAll(async () => {
  await payload.destroy()
})

describe('tablas de miembros', () => {
  it('pnpm migrate las crea con sus columnas', async () => {
    const columns = await rows(sql`
      SELECT table_name, column_name, data_type, is_nullable
      FROM information_schema.columns
      WHERE table_schema = 'public' AND table_name LIKE 'member%'
      ORDER BY table_name, column_name`)
    const byTable: Record<string, string[]> = {}
    for (const column of columns) {
      const table = String(column.table_name)
      const nullable = column.is_nullable === 'YES' ? '?' : ''
      ;(byTable[table] ??= []).push(
        `${String(column.column_name)}${nullable} ${String(column.data_type)}`,
      )
    }

    expect(Object.keys(byTable).sort()).toEqual(MEMBER_TABLES)
    expect(byTable.member).toEqual([
      'created_at timestamp with time zone',
      'email text',
      'email_verified boolean',
      'id text',
      'image? text',
      'name text',
      'updated_at timestamp with time zone',
    ])
    expect(byTable.member_session).toEqual([
      'created_at timestamp with time zone',
      'expires_at timestamp with time zone',
      'id text',
      'ip_address? text',
      'token text',
      'updated_at timestamp with time zone',
      'user_agent? text',
      'user_id text',
    ])
    expect(byTable.member_account).toEqual([
      'access_token? text',
      'access_token_expires_at? timestamp with time zone',
      'account_id text',
      'created_at timestamp with time zone',
      'id text',
      'id_token? text',
      'password? text',
      'provider_id text',
      'refresh_token? text',
      'refresh_token_expires_at? timestamp with time zone',
      'scope? text',
      'updated_at timestamp with time zone',
      'user_id text',
    ])
    expect(byTable.member_profile).toEqual([
      'breed_id? integer',
      'created_at timestamp with time zone',
      'id uuid',
      'is_default boolean',
      'member_id text',
      'name text',
    ])
    expect(byTable.member_progress).toEqual([
      'at bigint',
      'key text',
      'kind USER-DEFINED',
      'profile_id uuid',
      'removed boolean',
      'value jsonb',
    ])
    expect(byTable.member_rate_limit).toEqual([
      'count integer',
      'id text',
      'key text',
      'last_request bigint',
    ])
    expect(byTable.member_verification).toEqual([
      'created_at timestamp with time zone',
      'expires_at timestamp with time zone',
      'id text',
      'identifier text',
      'updated_at timestamp with time zone',
      'value text',
    ])
  })

  it('tienen índices para buscar por miembro y por identificador', async () => {
    const indexes = await rows(sql`
      SELECT tablename, indexdef FROM pg_indexes
      WHERE schemaname = 'public' AND tablename LIKE 'member%'`)
    const defs = indexes.map((index) => String(index.indexdef))

    const has = (table: string, column: string, unique = false) =>
      defs.some(
        (def) =>
          def.includes(`ON public.${table} `) &&
          def.includes(`(${column})`) &&
          (!unique || def.startsWith('CREATE UNIQUE INDEX')),
      )

    expect(has('member', 'email', true)).toBe(true)
    expect(has('member_session', 'token', true)).toBe(true)
    expect(has('member_session', 'user_id')).toBe(true)
    expect(has('member_account', 'user_id')).toBe(true)
    expect(has('member_verification', 'identifier')).toBe(true)
    expect(has('member_profile', 'member_id')).toBe(true)
    expect(
      defs.some(
        (def) =>
          def.startsWith('CREATE UNIQUE INDEX') &&
          def.includes('ON public.member_profile ') &&
          def.includes('(member_id)') &&
          def.includes('WHERE is_default'),
      ),
    ).toBe(true)
  })

  it('borrar un miembro borra sus sesiones y cuentas; el correo y el token no se repiten', async () => {
    const id = randomUUID()
    const email = `miembro-${id}@torrentearcano.test`
    const token = `token-${id}`
    await payload.db.drizzle.execute(sql`
      INSERT INTO member (id, name, email) VALUES (${id}, 'Miembro', ${email})`)
    await payload.db.drizzle.execute(sql`
      INSERT INTO member_session (id, expires_at, token, user_id)
      VALUES (${`s-${id}`}, now() + interval '1 day', ${token}, ${id})`)
    await payload.db.drizzle.execute(sql`
      INSERT INTO member_account (id, account_id, provider_id, user_id)
      VALUES (${`a-${id}`}, ${id}, 'credential', ${id})`)

    await expect(
      payload.db.drizzle.execute(sql`
        INSERT INTO member (id, name, email) VALUES (${randomUUID()}, 'Otro', ${email})`),
    ).rejects.toThrow()
    await expect(
      payload.db.drizzle.execute(sql`
        INSERT INTO member_session (id, expires_at, token, user_id)
        VALUES (${randomUUID()}, now(), ${token}, ${id})`),
    ).rejects.toThrow()

    const [created] = await rows(sql`
      SELECT email_verified, created_at IS NOT NULL AS dated FROM member WHERE id = ${id}`)
    expect(created).toEqual({ email_verified: false, dated: true })

    await payload.db.drizzle.execute(sql`DELETE FROM member WHERE id = ${id}`)
    const left = await rows(sql`
      SELECT (SELECT count(*) FROM member_session WHERE user_id = ${id})::int AS sessions,
             (SELECT count(*) FROM member_account WHERE user_id = ${id})::int AS accounts`)
    expect(left).toEqual([{ sessions: 0, accounts: 0 }])
  })

  it('el límite de peticiones tiene los campos que Better Auth guarda en la base', async () => {
    // `rateLimit.storage: 'database'` (AUTH-3) escribe el modelo `rateLimit`; cada campo suyo,
    // en snake_case, tiene que ser una columna de `member_rate_limit`.
    const model = getAuthTables({
      rateLimit: { storage: 'database', modelName: 'member_rate_limit' },
    }).rateLimit
    const columns = (
      await rows(sql`
        SELECT column_name FROM information_schema.columns
        WHERE table_schema = 'public' AND table_name = 'member_rate_limit'`)
    ).map((column) => String(column.column_name))
    for (const field of Object.keys(model!.fields)) {
      expect(columns, field).toContain(
        field.replace(/[A-Z]/g, (letter) => `_${letter.toLowerCase()}`),
      )
    }

    const key = `ip:${randomUUID()}`
    await payload.db.drizzle.execute(sql`
      INSERT INTO member_rate_limit (id, key, count, last_request)
      VALUES (${randomUUID()}, ${key}, 1, ${Date.now()})`)
    await expect(
      payload.db.drizzle.execute(sql`
        INSERT INTO member_rate_limit (id, key, count, last_request)
        VALUES (${randomUUID()}, ${key}, 1, ${Date.now()})`),
    ).rejects.toThrow()
    await payload.db.drizzle.execute(sql`DELETE FROM member_rate_limit WHERE key = ${key}`)
  })

  it('Payload las conoce, así que el push de desarrollo no las borra', () => {
    for (const table of MEMBER_TABLES) {
      expect(payload.db.tables[table], table).toBeDefined()
    }
  })
})

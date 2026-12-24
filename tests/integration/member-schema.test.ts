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
  'member_avatar',
  'member_block',
  'member_closed_session',
  'member_comment',
  'member_comment_block',
  'member_comment_report',
  'member_device',
  'member_entitlement',
  'member_game',
  'member_group',
  'member_group_member',
  'member_import_offer',
  'member_mute',
  'member_note',
  'member_post',
  'member_post_message',
  'member_post_person',
  'member_post_report',
  'member_profile',
  'member_progress',
  'member_progress_import',
  'member_progress_import_row',
  'member_rate_limit',
  'member_saved_guide',
  'member_session',
  'member_step_note',
  'member_trade',
  'member_trade_change',
  'member_trade_event',
  'member_trade_hold',
  'member_trade_item',
  'member_trade_list',
  'member_trade_report',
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
    expect(byTable.member_entitlement).toEqual([
      'created_at timestamp with time zone',
      'current_period_end? timestamp with time zone',
      'id uuid',
      'member_id text',
      'plan text',
      'provider_ref? text',
      'source USER-DEFINED',
      'status USER-DEFINED',
      'updated_at timestamp with time zone',
    ])
    expect(byTable.member_profile).toEqual([
      'breed_id? integer',
      'created_at timestamp with time zone',
      'gender? text',
      'id uuid',
      'is_default boolean',
      'level? integer',
      'member_id text',
      'name text',
      'server? text',
    ])
    expect(byTable.member_avatar).toEqual([
      'image bytea',
      'member_id text',
      'updated_at timestamp with time zone',
      'version text',
    ])
    expect(byTable.member_comment).toEqual([
      'body text',
      'created_at timestamp with time zone',
      'edited_at? timestamp with time zone',
      'guide_id integer',
      'hidden_by? text',
      'id uuid',
      'member_id text',
      'reports_cleared_at? timestamp with time zone',
      'status text',
    ])
    expect(byTable.member_comment_report).toEqual([
      'comment_id uuid',
      'created_at timestamp with time zone',
      'reason text',
      'reporter_id text',
    ])
    expect(byTable.member_comment_block).toEqual([
      'blocked_by? text',
      'created_at timestamp with time zone',
      'member_id text',
    ])
    expect(byTable.member_game).toEqual([
      'day date',
      'game text',
      'member_id text',
      'misses integer',
      'moved_at timestamp with time zone',
      'open boolean',
      'points integer',
      'round integer',
    ])
    expect(byTable.member_post).toEqual([
      'body text',
      'created_at timestamp with time zone',
      'expires_at timestamp with time zone',
      'hidden_by? text',
      'id uuid',
      'level integer',
      'member_id text',
      'needed integer',
      'profile_id uuid',
      'reports_cleared_at? timestamp with time zone',
      'server text',
      'status text',
      'target_kind text',
      'target_name text',
      'target_ref text',
    ])
    expect(byTable.member_post_person).toEqual([
      'joined_at? timestamp with time zone',
      'last_read_at timestamp with time zone',
      'left_at? timestamp with time zone',
      'member_id text',
      'post_id uuid',
      'profile_id uuid',
    ])
    expect(byTable.member_post_message).toEqual([
      'body text',
      'created_at timestamp with time zone',
      'hidden_by? text',
      'id uuid',
      'member_id text',
      'post_id uuid',
      'reports_cleared_at? timestamp with time zone',
    ])
    expect(byTable.member_post_report).toEqual([
      'created_at timestamp with time zone',
      'id uuid',
      'message_id? uuid',
      'post_id uuid',
      'reason text',
      'reporter_id text',
    ])
    expect(byTable.member_mute).toEqual([
      'created_at timestamp with time zone',
      'member_id text',
      'muted_id text',
      'profile_id? uuid',
    ])
    expect(byTable.member_trade_list).toEqual([
      'listed_at timestamp with time zone',
      'profile_id uuid',
    ])
    expect(byTable.member_trade_hold).toEqual([
      'monster_id integer',
      'profile_id uuid',
      'quantity integer',
    ])
    expect(byTable.member_trade).toEqual([
      'closed_at? timestamp with time zone',
      'created_at timestamp with time zone',
      'expires_at timestamp with time zone',
      'from_confirmed_at? timestamp with time zone',
      'from_member_id text',
      'from_profile_id uuid',
      'from_read_at? timestamp with time zone',
      'id uuid',
      'round integer',
      'server text',
      'status text',
      'to_confirmed_at? timestamp with time zone',
      'to_member_id text',
      'to_profile_id uuid',
      'to_read_at? timestamp with time zone',
      'turn text',
    ])
    expect(byTable.member_trade_item).toEqual([
      'monster_id integer',
      'quantity integer',
      'round integer',
      'side text',
      'trade_id uuid',
    ])
    expect(byTable.member_trade_event).toEqual([
      'body? text',
      'created_at timestamp with time zone',
      'hidden_by? text',
      'id uuid',
      'kind text',
      'member_id text',
      'round integer',
      'trade_id uuid',
    ])
    expect(byTable.member_trade_report).toEqual([
      'created_at timestamp with time zone',
      'event_id? uuid',
      'id uuid',
      'reason text',
      'reporter_id text',
      'reviewed_at? timestamp with time zone',
      'trade_id uuid',
    ])
    expect(byTable.member_trade_change).toEqual([
      'after integer',
      'before integer',
      'monster_id integer',
      'profile_id uuid',
      'trade_id uuid',
      'undone_at? timestamp with time zone',
    ])
    expect(byTable.member_block).toEqual([
      'blocked_by? text',
      'created_at timestamp with time zone',
      'member_id text',
    ])
    expect(byTable.member_closed_session).toEqual([
      'closed_at timestamp with time zone',
      'member_id text',
      'reason text',
      'token_hash text',
    ])
    expect(byTable.member_saved_guide).toEqual([
      'guide_id integer',
      'member_id text',
      'saved_at timestamp with time zone',
      'seen_at timestamp with time zone',
    ])
    expect(byTable.member_group).toEqual([
      'checklist_id integer',
      'created_at timestamp with time zone',
      'id uuid',
      'invite_code text',
      'invite_expires_at timestamp with time zone',
      'owner_member_id text',
      'owner_profile_id uuid',
    ])
    expect(byTable.member_group_member).toEqual([
      'checklist_id integer',
      'group_id uuid',
      'joined_at timestamp with time zone',
      'member_id text',
      'profile_id uuid',
    ])
    expect(byTable.member_import_offer).toEqual([
      'answered_at timestamp with time zone',
      'member_id text',
    ])
    expect(byTable.member_progress_import).toEqual([
      'created_at timestamp with time zone',
      'id uuid',
      'member_id text',
      'profile_id uuid',
      'undone_at? timestamp with time zone',
    ])
    expect(byTable.member_progress_import_row).toEqual([
      'import_id uuid',
      'key text',
      'kind USER-DEFINED',
      'new_at bigint',
      'prev_at? bigint',
      'prev_removed? boolean',
      'prev_value? jsonb',
    ])
    expect(byTable.member_device).toEqual([
      'created_at timestamp with time zone',
      'device_hash text',
      'ip_hash? text',
      'last_seen_at timestamp with time zone',
      'member_id text',
      'signed_up boolean',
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
    expect(byTable.member_note).toEqual([
      'guide_id integer',
      'member_id text',
      'step text',
      'text text',
      'updated_at timestamp with time zone',
    ])
    expect(byTable.member_step_note).toEqual([
      'guide_id integer',
      'profile_id uuid',
      'step text',
      'text text',
      'updated_at timestamp with time zone',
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
    expect(has('member_entitlement', 'member_id')).toBe(true)
    expect(has('member_device', 'device_hash, created_at')).toBe(true)
    expect(has('member_closed_session', 'member_id, closed_at')).toBe(true)
    expect(has('member_post', 'target_kind, target_ref, server, expires_at')).toBe(true)
    expect(has('member_post', 'member_id')).toBe(true)
    expect(has('member_post', 'expires_at')).toBe(true)
    expect(has('member_post_person', 'member_id')).toBe(true)
    expect(has('member_post_message', 'post_id, created_at')).toBe(true)
    expect(has('member_post_message', 'member_id')).toBe(true)
    expect(has('member_mute', 'muted_id')).toBe(true)
    for (const side of ['from', 'to']) {
      expect(has('member_trade', `${side}_member_id`)).toBe(true)
      expect(has('member_trade', `${side}_profile_id`)).toBe(true)
    }
    expect(has('member_trade_event', 'trade_id, created_at')).toBe(true)
    expect(has('member_trade_event', 'member_id')).toBe(true)
    expect(defs.find((def) => def.includes('member_trade_report_pending_idx'))).toMatch(
      /\(trade_id\) WHERE \(reviewed_at IS NULL\)/,
    )
    expect(has('member_trade_change', 'profile_id')).toBe(true)
    // Solo las almas repetidas: es lo que hace rápida la búsqueda de gente.
    expect(defs.find((def) => def.includes('member_progress_repeated_soul_idx'))).toMatch(
      /\(profile_id, key\) WHERE .*'soul'.*NOT removed.*\? 'n'/,
    )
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

  describe('member_entitlement', () => {
    const created: string[] = []
    // Borrar el miembro se lleva sus derechos por la cascada.
    afterAll(async () => {
      for (const id of created) {
        await payload.db.drizzle.execute(sql`DELETE FROM member WHERE id = ${id}`)
      }
    })

    async function member() {
      const id = randomUUID()
      created.push(id)
      await payload.db.drizzle.execute(sql`
        INSERT INTO member (id, name, email)
        VALUES (${id}, 'Miembro', ${`miembro-${id}@torrentearcano.test`})`)
      return id
    }

    function grant(
      memberId: string,
      { source = 'manual', status = 'active', ref = null as string | null } = {},
    ) {
      return payload.db.drizzle.execute(sql`
        INSERT INTO member_entitlement (member_id, source, plan, status, provider_ref)
        VALUES (${memberId}, ${source}::member_entitlement_source, 'premium',
                ${status}::member_entitlement_status, ${ref})`)
    }

    it('admite las cuatro fuentes y los cuatro estados, y nada más', async () => {
      const id = await member()
      for (const source of ['manual', 'polar', 'paddle', 'kofi']) await grant(id, { source })
      for (const status of ['active', 'canceled', 'past_due', 'revoked']) {
        await grant(id, { status })
      }
      await expect(grant(id, { source: 'paypal' })).rejects.toThrow()
      await expect(grant(id, { status: 'expired' })).rejects.toThrow()
    })

    it('empieza sin fin de periodo ni referencia, con fechas de creación y cambio', async () => {
      const id = await member()
      await grant(id)

      const [row] = await rows(sql`
        SELECT current_period_end, provider_ref, created_at IS NOT NULL AS created,
               updated_at IS NOT NULL AS updated
        FROM member_entitlement WHERE member_id = ${id}`)

      expect(row).toEqual({
        current_period_end: null,
        provider_ref: null,
        created: true,
        updated: true,
      })
    })

    it('la referencia del proveedor no se repite dentro de una fuente, pero la ausencia sí', async () => {
      const [one, two] = [await member(), await member()]
      const ref = `sub_${randomUUID()}`

      await grant(one, { source: 'polar', ref })
      await expect(grant(two, { source: 'polar', ref })).rejects.toThrow()
      await grant(two, { source: 'paddle', ref })
      await grant(one)
      await grant(one)
      await grant(two)
    })

    it('un miembro puede tener varias filas, y borrarlo las borra', async () => {
      const id = await member()
      await grant(id)
      await grant(id, { source: 'polar', ref: `sub_${randomUUID()}` })
      const count = () =>
        rows(sql`SELECT count(*)::int AS n FROM member_entitlement WHERE member_id = ${id}`)
      expect(await count()).toEqual([{ n: 2 }])

      await payload.db.drizzle.execute(sql`DELETE FROM member WHERE id = ${id}`)

      expect(await count()).toEqual([{ n: 0 }])
    })

    it('no admite una fila sin miembro', async () => {
      await expect(grant(randomUUID())).rejects.toThrow()
    })
  })

  it('Payload las conoce, así que el push de desarrollo no las borra', () => {
    for (const table of MEMBER_TABLES) {
      expect(payload.db.tables[table], table).toBeDefined()
    }
  })
})

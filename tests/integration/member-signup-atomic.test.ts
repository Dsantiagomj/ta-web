import { randomBytes, randomUUID } from 'node:crypto'

import { sql } from '@payloadcms/db-postgres'
import type { Payload } from 'payload'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'

import { DEVICE_COOKIE } from '@/lib/members/devices'

import {
  authFor,
  fakeNetwork,
  follow,
  freshEmail,
  freshIp,
  recordEmails,
  signIn,
  signUp,
  postJson,
} from './fixtures/member-auth-harness'
import { startPayload } from './payload'

// El registro con correo crea el miembro y su cuenta con clave a la vez o no crea nada, y dos
// registros simultáneos del mismo correo reciben los dos la respuesta de siempre.
let payload: Payload
let mail: ReturnType<typeof recordEmails>
let network: ReturnType<typeof fakeNetwork>
let auth: ReturnType<typeof authFor>

beforeAll(async () => {
  payload = await startPayload()
  auth = authFor(payload)
})

afterAll(async () => {
  await payload.destroy()
})

beforeEach(() => {
  mail = recordEmails()
  network = fakeNetwork()
})

afterEach(() => {
  mail.stop()
  network.restore()
})

async function rowsOf(email: string): Promise<{ members: number; accounts: number }> {
  const result = await payload.db.drizzle.execute(sql`
    SELECT count(DISTINCT m.id)::int AS members, count(a.id)::int AS accounts
    FROM member m LEFT JOIN member_account a ON a.user_id = m.id WHERE m.email = ${email}`)
  return result.rows[0] as { members: number; accounts: number }
}

/** Un trigger tumba el insert de la cuenta con clave de los correos «falla-…». */
async function failAccounts() {
  const db = payload.db.drizzle
  await db.execute(
    sql.raw(`create or replace function falla_cuenta() returns trigger language plpgsql as
      $$ begin
        if exists (select 1 from member m where m.id = new.user_id and m.email like 'falla-%')
        then raise exception 'fallo de prueba'; end if;
        return new;
      end $$`),
  )
  await db.execute(
    sql.raw(`create trigger falla_cuenta before insert on member_account
      for each row execute function falla_cuenta()`),
  )
  return () => db.execute(sql.raw('drop function falla_cuenta() cascade'))
}

/**
 * Lanza `start` y retiene los inserts en `member` hasta que `count` estén esperando: así todos
 * miraron antes si el correo existía, y ninguno lo encontró.
 */
async function holdingMemberInserts<T>(count: number, start: () => T): Promise<T> {
  return payload.db.drizzle.transaction(async (tx) => {
    await tx.execute(sql`LOCK TABLE member IN SHARE MODE`)
    const started = start()
    await vi.waitFor(
      async () => {
        const waiting = await tx.execute(sql`
          SELECT count(*)::int AS n FROM pg_locks
          WHERE relation = 'member'::regclass AND NOT granted`)
        expect(waiting.rows[0]).toEqual({ n: count })
      },
      { timeout: 5_000, interval: 20 },
    )
    return started
  })
}

describe('registro con correo, todo o nada', () => {
  it('si la base falla al guardar la clave no queda nada, y el correo se registra después', async () => {
    const email = `falla-${freshEmail()}`
    const restore = await failAccounts()
    try {
      const status = await signUp(auth, email).then(
        (response) => response.status,
        () => 500,
      )
      expect(status).toBeGreaterThanOrEqual(400)
    } finally {
      await restore()
    }
    expect(await rowsOf(email)).toEqual({ members: 0, accounts: 0 })
    expect(mail.to(email)).toHaveLength(0)

    expect((await signUp(auth, email)).status).toBe(200)
    expect(await rowsOf(email)).toEqual({ members: 1, accounts: 1 })
    const [message] = mail.to(email, 'verification')
    await follow(auth, message!.url)
    expect((await signIn(auth, email)).status).toBe(200)
  })

  it('si la base falla, lo que el navegador ya contaba de ese correo sigue contando', async () => {
    const email = `falla-${freshEmail()}`
    const device = {
      headers: { cookie: `${DEVICE_COOKIE}=${randomBytes(32).toString('base64url')}` },
    }
    const inBeta = authFor(payload, { MEMBERS_ENABLED: '1', MEMBERS_BETA_EMAILS: freshEmail() })
    expect((await signUp(inBeta, email, undefined, device)).status).toBe(200)
    const restore = await failAccounts()
    try {
      await signUp(auth, email, undefined, device).catch(() => undefined)
    } finally {
      await restore()
    }

    const statuses = []
    for (let i = 0; i < 3; i++) {
      statuses.push((await signUp(auth, freshEmail(), undefined, device)).status)
    }
    expect(statuses).toEqual([200, 200, 403])
  })

  it('dos registros a la vez con el mismo correo nuevo: los dos reciben 200 y sale un correo', async () => {
    const shape = async (response: Response) => {
      const { user, ...body } = (await response.json()) as { user?: Record<string, unknown> }
      const headers = [...response.headers.keys()].sort()
      return { status: response.status, headers, body, fields: Object.keys(user ?? {}).sort() }
    }
    const email = freshEmail()
    const both = await holdingMemberInserts(2, () =>
      [freshIp(), freshIp()].map(async (ip) => shape(await signUp(auth, email, undefined, { ip }))),
    )
    const [first, second] = await Promise.all(both)

    expect(first!.status).toBe(200)
    expect(second).toEqual(first)
    expect(await rowsOf(email)).toEqual({ members: 1, accounts: 1 })
    expect(mail.to(email)).toHaveLength(1)
  })
})

// Un miembro guardado sin su cuenta, de antes de que el registro fuera todo o nada. Lo completa
// quien abre el enlace que llega a ese correo, y nadie más.
describe('un miembro sin cuenta de antes', () => {
  async function halfMade() {
    const email = freshEmail()
    await payload.db.drizzle.execute(
      sql`INSERT INTO member (id, name, email, email_verified) VALUES (${randomUUID()}, 'Miembro', ${email}, false)`,
    )
    return email
  }

  it('recupera el acceso eligiendo clave desde su correo, y entra tras verificarlo', async () => {
    const email = await halfMade()
    await postJson(auth, '/request-password-reset', { email, redirectTo: '/restablecer' })
    const [reset] = mail.to(email, 'reset')
    const token = new URL(reset!.url).pathname.split('/').pop()
    const newPassword = 'otra-clave-larga-y-limpia-8'
    const done = await postJson(auth, '/reset-password', { newPassword, token }, { captcha: null })
    expect(done.status).toBe(200)

    // Entrar pide antes el correo verificado, y manda el enlace.
    expect((await signIn(auth, email, newPassword)).status).toBe(403)
    const [verification] = mail.to(email, 'verification')
    await follow(auth, verification!.url)
    expect((await signIn(auth, email, newPassword)).status).toBe(200)
    expect(await rowsOf(email)).toEqual({ members: 1, accounts: 1 })
  })

  it('la clave de un registro nuevo con ese correo no sirve para entrar', async () => {
    const email = await halfMade()
    expect((await signUp(auth, email)).status).toBe(200)

    expect((await signIn(auth, email)).status).toBe(401)
    expect(await rowsOf(email)).toEqual({ members: 1, accounts: 0 })
  })
})

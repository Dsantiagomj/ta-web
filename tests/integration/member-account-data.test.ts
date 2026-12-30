import { randomBytes, randomUUID } from 'node:crypto'

import { eq, inArray, sql } from '@payloadcms/db-postgres/drizzle'
import type { Payload } from 'payload'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest'

import { ACCOUNT_CODE_TTL_MS } from '@/lib/members/account-code'
import {
  CODE_CHECK_LIMIT,
  CODE_SEND_DAILY_LIMIT,
  CODE_SEND_LIMIT,
  handleCodePost,
  handleDeletePost,
  handleExportPost,
} from '@/lib/members/account-http'
import {
  member,
  memberAccount,
  memberAvatar,
  memberDevice,
  memberEntitlement,
  memberProfile,
  memberProgress,
  memberRateLimit,
  memberSession,
  memberVerification,
} from '@/lib/members/schema'

import {
  GOOD_PASSWORD,
  ORIGIN,
  SECRET,
  authFor,
  cookieFrom,
  fakeNetwork,
  freshEmail,
  freshIp,
  recordEmails,
  registerVerified,
  signIn,
  signUp,
  type HarnessAuth,
} from './fixtures/member-auth-harness'
import { saveAvatar } from '@/lib/members/avatar'
import { boardRateKeys } from '@/lib/board/rules'
import { deviceHmac } from '@/lib/members/devices'
import { setMemberEmailTransport } from '@/lib/members/email'
import { ensureDefaultProfile } from '@/lib/members/profiles'
import { tradeRateKeys } from '@/lib/trades/rules'

import { startPayload } from './payload'

// AUTH-11 y SA-03. La exportación y el borrado de la cuenta, y el código del correo que piden,
// contra los manejadores de verdad y un Postgres de verdad. Cada prueba crea sus miembros y los deja limpios.
let payload: Payload
let auth: HarnessAuth
let network: ReturnType<typeof fakeNetwork>
let mail: ReturnType<typeof recordEmails>
const created: string[] = []
const previousFlag = process.env.MEMBERS_ENABLED

const SECRETS = {
  accessToken: 'secreto-access-token-de-google',
  refreshToken: 'secreto-refresh-token-de-google',
  idToken: 'secreto-id-token-de-google',
}

const db = () => payload.db.drizzle
const env = { BETTER_AUTH_SECRET: SECRET, BETTER_AUTH_URL: ORIGIN }
const deps = () => ({ auth, db: db(), env })

type Seeded = {
  id: string
  email: string
  name: string
  profileId: string
  profileName: string
  headers: Headers
}

/** Un miembro con una cuenta de Google (con tokens), perfil, progreso, derecho y un contador. */
async function seedMember(tag: string): Promise<Seeded> {
  const { test } = await auth.$context
  const id = randomUUID()
  const email = `${tag}-${id}@torrentearcano.test`
  const name = `Aventurera ${tag}`
  const saved = await test.saveUser(test.createUser({ id, email, name }))
  created.push(saved.id)
  const profileName = `Personaje ${tag}`
  // El alta no crea perfil: se le da su personaje.
  const [profile] = await db()
    .insert(memberProfile)
    .values({ memberId: id, name: profileName, isDefault: true })
    .returning({ id: memberProfile.id })
  await db()
    .insert(memberProgress)
    .values({
      profileId: profile!.id,
      kind: 'quest',
      key: '1203',
      value: { o: 'done' },
      at: 1_700_000_000_000,
      removed: false,
    })
  await db()
    .insert(memberProgress)
    .values({
      profileId: profile!.id,
      kind: 'soul',
      key: '62',
      value: { n: 4 },
      at: 1_700_000_000_001,
      removed: false,
    })
  await db()
    .insert(memberEntitlement)
    .values({ memberId: id, source: 'manual', plan: 'beta', status: 'active' })
  await saveAvatar(db(), id, AVATAR_BYTES)
  await db()
    .insert(memberAccount)
    .values({
      id: randomUUID(),
      accountId: `google-${id}`,
      providerId: 'google',
      userId: id,
      accessToken: SECRETS.accessToken,
      refreshToken: SECRETS.refreshToken,
      idToken: SECRETS.idToken,
      scope: 'openid email',
    })
  await db()
    .insert(memberVerification)
    .values({
      id: randomUUID(),
      identifier: `reset-password:${randomUUID()}`,
      value: id,
      expiresAt: new Date(Date.now() + 3_600_000),
    })
  await db()
    .insert(memberVerification)
    .values({
      id: randomUUID(),
      identifier: email,
      value: 'x',
      expiresAt: new Date(Date.now() + 1),
    })
  await db()
    .insert(memberRateLimit)
    .values({ id: randomUUID(), key: `progress:${id}`, count: 3, lastRequest: Date.now() })
  const headers = await test.getAuthHeaders({ userId: id })
  return { id, email, name, profileId: profile!.id, profileName, headers }
}

/** Cuántas filas de este miembro hay en cada tabla (las de verificación y límite, por su clave). */
async function rowsOf(m: Seeded) {
  const count = async (query: Promise<unknown[]>) => (await query).length
  return {
    member: await count(db().select().from(member).where(eq(member.id, m.id))),
    sessions: await count(db().select().from(memberSession).where(eq(memberSession.userId, m.id))),
    accounts: await count(db().select().from(memberAccount).where(eq(memberAccount.userId, m.id))),
    profiles: await count(
      db().select().from(memberProfile).where(eq(memberProfile.memberId, m.id)),
    ),
    progress: await count(
      db().select().from(memberProgress).where(eq(memberProgress.profileId, m.profileId)),
    ),
    entitlements: await count(
      db().select().from(memberEntitlement).where(eq(memberEntitlement.memberId, m.id)),
    ),
    avatars: await count(db().select().from(memberAvatar).where(eq(memberAvatar.memberId, m.id))),
    verifications: await count(
      db()
        .select()
        .from(memberVerification)
        .where(
          sql`${memberVerification.value} = ${m.id} or lower(${memberVerification.identifier}) = ${m.email}`,
        ),
    ),
    rateLimits: await count(
      db()
        .select()
        .from(memberRateLimit)
        .where(eq(memberRateLimit.key, `progress:${m.id}`)),
    ),
  }
}

type ExportedData = {
  version: number
  avatar: object | null
  member: object
  linkedProviders: object[]
  sessions: object[]
  profiles: { progress: object[] }[]
  entitlements: object[]
  comments: object[]
  commentReports: object[]
  devices: object[]
  savedGuides: object[]
}

/** Bytes cualesquiera: la exportación los devuelve tal cual, sin mirar si son una imagen. */
const AVATAR_BYTES = Buffer.from('imagen-de-cuenta-de-prueba')

const CODE_URL = `${ORIGIN}/api/cuenta/codigo`
const EXPORT_URL = `${ORIGIN}/api/cuenta/exportar`
const DELETE_URL = `${ORIGIN}/api/cuenta/borrar`

type Handler = typeof handleCodePost
type Extra = { origin?: string | null; now?: () => number }

/** Un POST JSON a un manejador, con el Origin del sitio salvo que `extra` diga otro. */
function post(
  handler: Handler,
  url: string,
  headers: Headers | undefined,
  body: unknown,
  extra: Extra = {},
) {
  const out = new Headers(headers)
  out.set('content-type', 'application/json')
  const origin = extra.origin === undefined ? ORIGIN : extra.origin
  if (origin) out.set('origin', origin)
  return handler(new Request(url, { method: 'POST', headers: out, body: JSON.stringify(body) }), {
    ...deps(),
    now: extra.now,
  })
}

const codeRequest = (headers: Headers | undefined, body: unknown, extra?: Extra) =>
  post(handleCodePost, CODE_URL, headers, body, extra)
const exportRequest = (headers: Headers | undefined, body: unknown, extra?: Extra) =>
  post(handleExportPost, EXPORT_URL, headers, body, extra)
const deleteRequest = (headers: Headers | undefined, body: unknown, extra?: Extra) =>
  post(handleDeletePost, DELETE_URL, headers, body, extra)

type Code = { code: string; challenge: string }

/** Pide un código para la acción y lo saca del correo, como haría el miembro. */
async function askCode(m: { email: string; headers: Headers }, action: 'export' | 'delete') {
  const response = await codeRequest(m.headers, { action })
  expect(response.status).toBe(200)
  const { challenge } = (await response.json()) as { challenge: string }
  const sent = mail.to(m.email, `${action}-code`).at(-1)
  expect(sent).toBeDefined()
  return { code: sent!.code, challenge } satisfies Code
}

/** Como `askCode`, con el reloj del servidor en `now`. */
async function askCodeAt(
  m: { email: string; headers: Headers },
  action: 'export' | 'delete',
  now: number,
) {
  const response = await codeRequest(m.headers, { action }, { now: () => now })
  expect(response.status).toBe(200)
  const { challenge } = (await response.json()) as { challenge: string }
  const sent = mail.to(m.email, `${action}-code`).at(-1)
  expect(sent).toBeDefined()
  return { code: sent!.code, challenge } satisfies Code
}

/** Un código de seis cifras que no es `code`. */
const otherThan = (code: string) => String((Number(code) + 1) % 1_000_000).padStart(6, '0')

async function exportWithCode(m: Seeded) {
  return exportRequest(m.headers, await askCode(m, 'export'))
}

async function deleteWithCode(m: { email: string; headers: Headers }) {
  return deleteRequest(m.headers, { email: m.email, ...(await askCode(m, 'delete')) })
}

/** Lo que queda de los códigos de este miembro: filas de verificación y contadores. */
async function codeLeftovers(memberId: string) {
  const rows = await db()
    .select({ id: memberVerification.id })
    .from(memberVerification)
    .where(sql`${memberVerification.identifier} like ${`account-code:%:${memberId}`}`)
  const limits = await db()
    .select({ key: memberRateLimit.key })
    .from(memberRateLimit)
    .where(sql`${memberRateLimit.key} like ${`account-code-%:${memberId}`}`)
  return { rows: rows.length, limits: limits.length }
}

beforeAll(async () => {
  payload = await startPayload()
  auth = authFor(payload)
})
beforeEach(() => {
  process.env.MEMBERS_ENABLED = '1'
  network = fakeNetwork()
  mail = recordEmails()
})
afterEach(() => {
  mail.stop()
  network.restore()
  if (previousFlag === undefined) delete process.env.MEMBERS_ENABLED
  else process.env.MEMBERS_ENABLED = previousFlag
})
afterAll(async () => {
  if (created.length === 0) return
  await db().delete(member).where(inArray(member.id, created))
  for (const id of created) {
    await db()
      .delete(memberRateLimit)
      .where(sql`${memberRateLimit.key} like ${`%:${id}`}`)
    await db()
      .delete(memberVerification)
      .where(sql`${memberVerification.identifier} like ${`account-code:%:${id}`}`)
  }
})

describe('POST /api/cuenta/codigo', () => {
  it('responde 404 apagadas, 403 sin Origin (o con otro) y 401 sin sesión', async () => {
    const m = await seedMember('code-guards')
    delete process.env.MEMBERS_ENABLED
    expect((await codeRequest(m.headers, { action: 'export' })).status).toBe(404)
    process.env.MEMBERS_ENABLED = '1'
    expect((await codeRequest(m.headers, { action: 'export' }, { origin: null })).status).toBe(403)
    expect(
      (await codeRequest(m.headers, { action: 'export' }, { origin: 'https://otro.example' }))
        .status,
    ).toBe(403)
    expect((await codeRequest(undefined, { action: 'export' })).status).toBe(401)
    expect(mail.messages).toEqual([])
  })

  it('rechaza una acción desconocida sin mandar correo', async () => {
    const m = await seedMember('code-action')
    const response = await codeRequest(m.headers, { action: 'otra' })
    expect(response.status).toBe(400)
    expect(await response.json()).toEqual({ error: 'invalid_body' })
    expect(mail.messages).toEqual([])
  })

  it('manda seis cifras al correo de la cuenta; la respuesta y la base no llevan el código', async () => {
    const m = await seedMember('code-send')
    const response = await codeRequest(m.headers, { action: 'delete' })
    expect(response.status).toBe(200)
    expect(response.headers.get('cache-control')).toBe('private, no-store')
    const text = await response.text()
    const [sent] = mail.to(m.email, 'delete-code')
    expect(mail.messages).toHaveLength(1)
    expect(sent!.code).toMatch(/^\d{6}$/)
    expect(text).not.toContain(sent!.code)
    expect(JSON.parse(text)).toEqual({ challenge: expect.stringMatching(/^[\w-]{32}$/) })

    const rows = await db()
      .select()
      .from(memberVerification)
      .where(eq(memberVerification.identifier, `account-code:delete:${m.id}`))
    expect(rows).toHaveLength(1)
    expect(rows[0]!.value).not.toContain(sent!.code)
    expect(rows[0]!.value).not.toContain(JSON.parse(text).challenge)
  })

  it('si el correo no sale contesta 500 y el código anterior sigue valiendo', async () => {
    const m = await seedMember('code-send-fails')
    const old = await askCode(m, 'export')
    let unsent = ''
    setMemberEmailTransport(async (message) => {
      if ('code' in message) unsent = message.code
      throw new Error('correo caído')
    })
    const failed = await codeRequest(m.headers, { action: 'export' })
    expect(failed.status).toBe(500)
    expect(await failed.text()).toBe('')

    // El que no llegó no vale ni queda guardado; solo hay un código vivo, el de antes.
    expect(unsent).toMatch(/^\d{6}$/)
    expect((await codeLeftovers(m.id)).rows).toBe(1)
    if (unsent !== old.code) {
      expect((await exportRequest(m.headers, { ...old, code: unsent })).status).toBe(403)
    }
    expect((await exportRequest(m.headers, old)).status).toBe(200)
  })

  it('si la base no guarda el código, no sale ningún correo y el anterior sigue valiendo', async () => {
    const m = await seedMember('code-save-fails')
    const old = await askCode(m, 'export')
    await db().execute(
      sql.raw(`create or replace function falla_codigo() returns trigger language plpgsql as
        $$ begin raise exception 'fallo de prueba'; end $$`),
    )
    await db().execute(
      sql.raw(`create or replace trigger falla_codigo before insert on member_verification
        for each row execute function falla_codigo()`),
    )
    try {
      expect((await codeRequest(m.headers, { action: 'export' })).status).toBe(500)
    } finally {
      await db().execute(sql.raw('drop function falla_codigo() cascade'))
    }
    expect(mail.to(m.email, 'export-code')).toHaveLength(1)
    expect((await exportRequest(m.headers, old)).status).toBe(200)
  })

  it('mientras sale el correo vale el código anterior, y al salir solo el nuevo', async () => {
    const m = await seedMember('code-while-sending')
    const old = await askCode(m, 'export')
    let during: number | undefined
    let code = ''
    setMemberEmailTransport(async (message) => {
      if ('code' in message) code = message.code
      during = (await codeLeftovers(m.id)).rows
    })
    const response = await codeRequest(m.headers, { action: 'export' })
    const { challenge } = (await response.json()) as { challenge: string }
    expect(during).toBe(2)
    expect((await codeLeftovers(m.id)).rows).toBe(1)
    expect((await exportRequest(m.headers, old)).status).toBe(403)
    expect((await exportRequest(m.headers, { code, challenge })).status).toBe(200)
  })

  it('si no se puede quitar el anterior, el código que llegó vale', async () => {
    const m = await seedMember('code-retire-fails')
    await askCode(m, 'export')
    await db().execute(
      sql.raw(`create or replace function falla_retirar() returns trigger language plpgsql as
        $$ begin raise exception 'fallo de prueba'; end $$`),
    )
    await db().execute(
      sql.raw(`create or replace trigger falla_retirar before delete on member_verification
        for each row execute function falla_retirar()`),
    )
    let fresh: Code
    try {
      fresh = await askCode(m, 'export')
    } finally {
      await db().execute(sql.raw('drop function falla_retirar() cascade'))
    }
    expect((await exportRequest(m.headers, fresh)).status).toBe(200)
  })

  it('dos peticiones a la vez: si a la segunda no le sale el correo, vale el de la primera', async () => {
    const m = await seedMember('code-two-at-once')
    let first = ''
    let second: Response | undefined
    setMemberEmailTransport(async (message) => {
      if (!('code' in message)) return
      if (first) throw new Error('correo caído')
      first = message.code
      second = await codeRequest(m.headers, { action: 'export' })
    })
    const response = await codeRequest(m.headers, { action: 'export' })
    const { challenge } = (await response.json()) as { challenge: string }
    expect(second?.status).toBe(500)
    expect((await codeLeftovers(m.id)).rows).toBe(1)
    expect((await exportRequest(m.headers, { code: first, challenge })).status).toBe(200)
  })

  it('dos peticiones a la vez: vale el código del último correo que sale', async () => {
    const m = await seedMember('code-last-sent')
    const old = await askCode(m, 'export')
    const codes: string[] = []
    let second: Response | undefined
    setMemberEmailTransport(async (message) => {
      if (!('code' in message)) return
      codes.push(message.code)
      // El primer correo tarda: la segunda petición empieza y termina mientras sale.
      if (codes.length === 1) second = await codeRequest(m.headers, { action: 'export' })
    })
    const response = await codeRequest(m.headers, { action: 'export' })
    const last = (await response.json()) as { challenge: string }
    const early = (await second!.json()) as { challenge: string }
    expect((await codeLeftovers(m.id)).rows).toBe(1)
    expect((await exportRequest(m.headers, old)).status).toBe(403)
    expect((await exportRequest(m.headers, { code: codes[1], ...early })).status).toBe(403)
    expect((await exportRequest(m.headers, { code: codes[0], ...last })).status).toBe(200)
  })

  it('si otra petición ya quitó el código y no se puede volver a guardar, contesta que falló', async () => {
    const m = await seedMember('code-save-fails')
    let sent = 0
    setMemberEmailTransport(async (message) => {
      if (!('code' in message)) return
      sent += 1
      if (sent > 1) return
      // La segunda petición termina mientras sale el primer correo, y después falla la base.
      await codeRequest(m.headers, { action: 'export' })
      await db().execute(
        sql.raw(`create or replace function falla_retirar() returns trigger language plpgsql as
          $$ begin raise exception 'fallo de prueba'; end $$`),
      )
      await db().execute(
        sql.raw(`create or replace trigger falla_retirar before delete on member_verification
          for each row execute function falla_retirar()`),
      )
    })
    try {
      expect((await codeRequest(m.headers, { action: 'export' })).status).toBe(500)
    } finally {
      await db().execute(sql.raw('drop function if exists falla_retirar() cascade'))
    }
  })

  it('si la base deja de contestar cuando el correo ya salió, el código que llegó vale después', async () => {
    const m = await seedMember('code-base-down')
    let code = ''
    setMemberEmailTransport(async (message) => {
      if (!('code' in message)) return
      code = message.code
      await db().execute(sql.raw('alter table member_verification rename to verificacion_aparte'))
    })
    let response: Response
    try {
      response = await codeRequest(m.headers, { action: 'export' })
    } finally {
      await db().execute(
        sql.raw('alter table if exists verificacion_aparte rename to member_verification'),
      )
    }
    expect(response.status).toBe(200)
    const { challenge } = (await response.json()) as { challenge: string }
    expect((await exportRequest(m.headers, { code, challenge })).status).toBe(200)
  })

  it('si la cuenta se borra mientras sale el correo no guarda el código y contesta 401', async () => {
    const m = await seedMember('code-deleted-midway')
    setMemberEmailTransport(async () => {
      await db().delete(member).where(eq(member.id, m.id))
    })
    expect((await codeRequest(m.headers, { action: 'export' })).status).toBe(401)
    expect((await codeLeftovers(m.id)).rows).toBe(0)
  })

  it('un correo que no sale cuenta igual para los límites de envío', async () => {
    const m = await seedMember('code-send-fails-rate')
    setMemberEmailTransport(async () => {
      throw new Error('correo caído')
    })
    for (let i = 0; i < CODE_SEND_LIMIT.max; i++) {
      expect((await codeRequest(m.headers, { action: 'export' })).status).toBe(500)
    }
    expect((await codeRequest(m.headers, { action: 'export' })).status).toBe(429)
  })

  it('limita los correos por miembro', async () => {
    const m = await seedMember('code-rate')
    for (let i = 0; i < 3; i++) {
      expect((await codeRequest(m.headers, { action: 'export' })).status).toBe(200)
    }
    const limited = await codeRequest(m.headers, { action: 'export' })
    expect(limited.status).toBe(429)
    expect(limited.headers.get('retry-after')).toBeTruthy()
    expect(mail.messages).toHaveLength(3)
  })

  it('limita también los correos de un día', async () => {
    const m = await seedMember('code-rate-day')
    const start = Date.now()
    // Pasada la ventana corta (diez minutos), otra tanda; el tope del día corta antes.
    const at = (i: number) => ({
      now: () => start + Math.floor(i / CODE_SEND_LIMIT.max) * 11 * 60_000 + i * 1_000,
    })
    for (let i = 0; i < CODE_SEND_DAILY_LIMIT.max; i++) {
      expect((await codeRequest(m.headers, { action: 'export' }, at(i))).status, `${i}`).toBe(200)
    }
    const limited = await codeRequest(
      m.headers,
      { action: 'export' },
      at(CODE_SEND_DAILY_LIMIT.max + CODE_SEND_LIMIT.max),
    )
    expect(limited.status).toBe(429)
    expect(limited.headers.get('retry-after')).toBe(String(CODE_SEND_DAILY_LIMIT.windowMs / 1000))
    expect(mail.messages).toHaveLength(CODE_SEND_DAILY_LIMIT.max)
  })
})

describe('POST /api/cuenta/exportar', () => {
  it('responde 404 apagadas, 403 sin Origin (o con otro) y 401 sin sesión', async () => {
    const m = await seedMember('exp-off')
    const code = await askCode(m, 'export')
    delete process.env.MEMBERS_ENABLED
    expect((await exportRequest(m.headers, code)).status).toBe(404)
    process.env.MEMBERS_ENABLED = '1'
    expect((await exportRequest(m.headers, code, { origin: null })).status).toBe(403)
    expect((await exportRequest(m.headers, code, { origin: 'https://otro.example' })).status).toBe(
      403,
    )
    expect((await exportRequest(undefined, code)).status).toBe(401)
  })

  it('la sesión sola no basta: sin código 400, con uno equivocado 403', async () => {
    const m = await seedMember('exp-nocode')
    const missing = await exportRequest(m.headers, {})
    expect(missing.status).toBe(400)
    expect(await missing.json()).toEqual({ error: 'invalid_body' })

    const { code, challenge } = await askCode(m, 'export')
    const wrong = await exportRequest(m.headers, { code: otherThan(code), challenge })
    expect(wrong.status).toBe(403)
    expect(await wrong.json()).toEqual({ error: 'code_invalid' })
    // Un intento equivocado no gasta el código bueno.
    expect((await exportRequest(m.headers, { code, challenge })).status).toBe(200)
  })

  it('el código vale una vez', async () => {
    const m = await seedMember('exp-once')
    const code = await askCode(m, 'export')
    expect((await exportRequest(m.headers, code)).status).toBe(200)
    expect((await exportRequest(m.headers, code)).status).toBe(403)
  })

  it('el código vale solo con su testigo y solo para exportar', async () => {
    const m = await seedMember('exp-bound')
    const code = await askCode(m, 'export')
    expect((await exportRequest(m.headers, { ...code, challenge: 'A'.repeat(32) })).status).toBe(
      403,
    )
    const forDelete = await askCode(m, 'delete')
    expect((await exportRequest(m.headers, forDelete)).status).toBe(403)
    expect((await exportRequest(m.headers, code)).status).toBe(200)
  })

  it('el código caduca a los diez minutos', async () => {
    const m = await seedMember('exp-late')
    const code = await askCode(m, 'export')
    const late = () => Date.now() + ACCOUNT_CODE_TTL_MS + 1_000
    expect((await exportRequest(m.headers, code, { now: late })).status).toBe(403)
  })

  it('pedir otro código anula el anterior', async () => {
    const m = await seedMember('exp-replace')
    const old = await askCode(m, 'export')
    const fresh = await askCode(m, 'export')
    expect((await exportRequest(m.headers, old)).status).toBe(403)
    expect((await exportRequest(m.headers, fresh)).status).toBe(200)
  })

  it('el código de otro miembro no sirve', async () => {
    const mine = await seedMember('exp-code-mine')
    const other = await seedMember('exp-code-other')
    const theirs = await askCode(other, 'export')
    expect((await exportRequest(mine.headers, theirs)).status).toBe(403)
    expect((await exportRequest(other.headers, theirs)).status).toBe(200)
  })

  it('limita los intentos de escribir el código', async () => {
    const m = await seedMember('exp-guess')
    const { code, challenge } = await askCode(m, 'export')
    const start = Date.now()
    // Un minuto y pico entre intentos: el límite de descargas no salta, el de los códigos sí.
    const at = (i: number) => ({ now: () => start + i * 61_000 })
    for (let i = 0; i < 5; i++) {
      const wrong = await exportRequest(m.headers, { code: otherThan(code), challenge }, at(i))
      expect(wrong.status).toBe(403)
    }
    const limited = await exportRequest(m.headers, { code, challenge }, at(5))
    expect(limited.status).toBe(429)
    expect(limited.headers.get('retry-after')).toBeTruthy()
  })

  it('limita también los intentos de un día, aunque pasen las ventanas cortas', async () => {
    const m = await seedMember('exp-guess-day')
    const start = Date.now()
    const window = 11 * 60_000
    let wrong = 0
    // Tandas de intentos equivocados, cada una en una ventana corta nueva.
    for (let w = 0; wrong < 4 * CODE_CHECK_LIMIT.max; w++) {
      const t = start + w * window
      const { code, challenge } = await askCodeAt(m, 'export', t)
      for (let i = 0; i < CODE_CHECK_LIMIT.max; i++, wrong++) {
        const response = await exportRequest(
          m.headers,
          { code: otherThan(code), challenge },
          { now: () => t + 1_000 + i * 61_000 },
        )
        expect(response.status, `${w}:${i}`).toBe(403)
      }
    }
    // En otra ventana corta, ni el código bueno pasa: el tope del día ya se gastó.
    const t = start + 4 * window
    const fresh = await askCodeAt(m, 'export', t)
    const limited = await exportRequest(m.headers, fresh, { now: () => t + 1_000 })
    expect(limited.status).toBe(429)
    expect(Number(limited.headers.get('retry-after'))).toBeGreaterThan(
      CODE_CHECK_LIMIT.windowMs / 1000,
    )
  })

  it('devuelve un JSON adjunto, sin caché, con los datos del miembro', async () => {
    const m = await seedMember('exp')
    const response = await exportWithCode(m)
    expect(response.status).toBe(200)
    expect(response.headers.get('content-type')).toMatch(/^application\/json/)
    expect(response.headers.get('content-disposition')).toMatch(
      /^attachment; filename="torrente-arcano-mis-datos-\d{4}-\d{2}-\d{2}\.json"$/,
    )
    expect(response.headers.get('cache-control')).toBe('private, no-store')

    const data = (await response.json()) as ExportedData
    expect(data.version).toBe(7)
    expect(data.comments).toEqual([])
    expect(data.commentReports).toEqual([])
    expect(data.devices).toEqual([])
    expect(data.savedGuides).toEqual([])
    expect(data.avatar).toEqual({
      contentType: 'image/webp',
      base64: AVATAR_BYTES.toString('base64'),
      updatedAt: expect.any(String),
    })
    expect(data.member).toMatchObject({ name: m.name, email: m.email, emailVerified: true })
    expect(data.linkedProviders).toEqual([
      { providerId: 'google', accountId: `google-${m.id}`, linkedAt: expect.any(String) },
    ])
    expect(data.sessions.length).toBeGreaterThanOrEqual(1)
    expect(data.profiles).toHaveLength(1)
    expect(data.profiles[0]).toMatchObject({
      id: m.profileId,
      name: m.profileName,
      isDefault: true,
    })
    expect(data.profiles[0].progress).toEqual([
      { kind: 'quest', key: '1203', value: { o: 'done' }, at: 1_700_000_000_000, removed: false },
      // El contador de almas sale tal como está guardado.
      { kind: 'soul', key: '62', value: { n: 4 }, at: 1_700_000_000_001, removed: false },
    ])
    expect(data.entitlements).toEqual([
      expect.objectContaining({ source: 'manual', plan: 'beta', status: 'active' }),
    ])
  })

  it('saca los navegadores desde los que entró, sin los HMAC del dispositivo ni de la IP', async () => {
    const m = await seedMember('exp-devices')
    await db().insert(memberDevice).values({
      memberId: m.id,
      deviceHash: 'hmac-del-dispositivo-que-no-debe-salir',
      ipHash: 'hmac-de-la-ip-que-no-debe-salir',
      signedUp: true,
    })
    const text = await (await exportWithCode(m)).text()
    expect(text).not.toContain('hmac-del-dispositivo-que-no-debe-salir')
    expect(text).not.toContain('hmac-de-la-ip-que-no-debe-salir')
    expect((JSON.parse(text) as ExportedData).devices).toEqual([
      { signedUp: true, firstSeenAt: expect.any(String), lastSeenAt: expect.any(String) },
    ])
  })

  it('solo saca los campos permitidos: ningún secreto, token ni hash', async () => {
    const m = await seedMember('exp-secrets')
    const [row] = await db().select().from(memberSession).where(eq(memberSession.userId, m.id))
    await db()
      .update(memberAccount)
      .set({ password: 'hash-de-contrasena-que-no-debe-salir' })
      .where(eq(memberAccount.userId, m.id))
    const text = await (await exportWithCode(m)).text()
    for (const secret of [
      ...Object.values(SECRETS),
      'hash-de-contrasena-que-no-debe-salir',
      row!.token,
      row!.id,
    ]) {
      expect(text).not.toContain(secret)
    }
    const data = JSON.parse(text) as ExportedData
    expect(Object.keys(data).sort()).toEqual([
      'avatar',
      'board',
      'commentReports',
      'comments',
      'devices',
      'entitlements',
      'exportedAt',
      'games',
      'groups',
      'linkedProviders',
      'member',
      'notes',
      'profiles',
      'savedGuides',
      'sessions',
      'support',
      'trades',
      'version',
    ])
    expect(Object.keys(data.member).sort()).toEqual([
      'createdAt',
      'email',
      'emailVerified',
      'image',
      'name',
    ])
    expect(Object.keys(data.linkedProviders[0]!).sort()).toEqual([
      'accountId',
      'linkedAt',
      'providerId',
    ])
    expect(Object.keys(data.sessions[0]!).sort()).toEqual([
      'createdAt',
      'expiresAt',
      'ipAddress',
      'userAgent',
    ])
    expect(Object.keys(data.profiles[0]!).sort()).toEqual([
      'breedId',
      'createdAt',
      'gender',
      'id',
      'isDefault',
      'level',
      'name',
      'progress',
      'server',
    ])
    expect(Object.keys(data.entitlements[0]!).sort()).toEqual([
      'createdAt',
      'currentPeriodEnd',
      'plan',
      'providerRef',
      'source',
      'status',
    ])
  })

  it('nunca incluye datos de otro miembro', async () => {
    const mine = await seedMember('exp-mine')
    const other = await seedMember('exp-other')
    const text = await (await exportWithCode(mine)).text()
    for (const foreign of [other.id, other.email, other.name, other.profileName, other.profileId]) {
      expect(text).not.toContain(foreign)
    }
  })

  it('limita las descargas por miembro', async () => {
    const m = await seedMember('exp-rate')
    for (let i = 0; i < 5; i++) expect((await exportRequest(m.headers, {})).status).toBe(400)
    const limited = await exportRequest(m.headers, {})
    expect(limited.status).toBe(429)
    expect(limited.headers.get('retry-after')).toBeTruthy()
  })
})

describe('POST /api/cuenta/borrar', () => {
  it('responde 404 apagadas, 403 sin Origin (o con otro) y 401 sin sesión', async () => {
    const m = await seedMember('del-guards')
    const code = await askCode(m, 'delete')
    const body = { email: m.email, ...code }
    delete process.env.MEMBERS_ENABLED
    expect((await deleteRequest(m.headers, body)).status).toBe(404)
    process.env.MEMBERS_ENABLED = '1'
    expect((await deleteRequest(m.headers, body, { origin: null })).status).toBe(403)
    expect((await deleteRequest(m.headers, body, { origin: 'https://otro.example' })).status).toBe(
      403,
    )
    expect((await deleteRequest(undefined, body)).status).toBe(401)
    expect((await rowsOf(m)).member).toBe(1)
  })

  it('la sesión sola no basta: sin código 400, con uno equivocado 403, y no borra nada', async () => {
    const m = await seedMember('del-nocode')
    const before = await rowsOf(m)
    const missing = await deleteRequest(m.headers, { email: m.email })
    expect(missing.status).toBe(400)
    expect(await missing.json()).toEqual({ error: 'invalid_body' })

    const { code, challenge } = await askCode(m, 'delete')
    const wrong = await deleteRequest(m.headers, {
      email: m.email,
      code: otherThan(code),
      challenge,
    })
    expect(wrong.status).toBe(403)
    expect(await wrong.json()).toEqual({ error: 'code_invalid' })
    const forExport = await askCode(m, 'export')
    expect((await deleteRequest(m.headers, { email: m.email, ...forExport })).status).toBe(403)
    expect(await rowsOf(m)).toEqual(before)
  })

  it('con otro correo escrito no borra nada ni gasta el código (400 email_mismatch)', async () => {
    const m = await seedMember('del-mismatch')
    const code = await askCode(m, 'delete')
    const before = await rowsOf(m)
    const response = await deleteRequest(m.headers, { email: 'otro@torrentearcano.test', ...code })
    expect(response.status).toBe(400)
    expect(await response.json()).toEqual({ error: 'email_mismatch' })
    expect(await rowsOf(m)).toEqual(before)
    expect((await deleteRequest(m.headers, { email: m.email, ...code })).status).toBe(200)
  })

  it('borra también los registros apuntados con ese correo, y no los de otro', async () => {
    const m = await seedMember('del-notes')
    const other = await seedMember('del-notes-otro')
    const noted = async (device: string) => {
      const rows = await db()
        .select({ key: memberRateLimit.key })
        .from(memberRateLimit)
        .where(sql`starts_with(${memberRateLimit.key}, ${`signup-device:${device}`})`)
      return rows.length
    }
    const [mine, theirs] = [randomBytes(32), randomBytes(32)].map((id) => id.toString('base64url'))
    for (const [email, id] of [
      [m.email, mine!],
      [other.email, theirs!],
    ] as const) {
      const response = await signUp(auth, email, GOOD_PASSWORD, {
        ip: freshIp(),
        headers: { cookie: `ta-device=${id}` },
      })
      expect(response.status).toBe(200)
      expect(await noted(deviceHmac(SECRET, 'device', id))).toBe(1)
    }

    const code = await askCode(m, 'delete')
    expect((await deleteRequest(m.headers, { email: m.email, ...code })).status).toBe(200)

    expect(await noted(deviceHmac(SECRET, 'device', mine!))).toBe(0)
    expect(await noted(deviceHmac(SECRET, 'device', theirs!))).toBe(1)
  })

  it('borra también sus contadores del tablero de anuncios y de los intercambios', async () => {
    const m = await seedMember('del-board')
    const keys = [...boardRateKeys(m.id), ...tradeRateKeys(m.id)]
    await db()
      .insert(memberRateLimit)
      .values(
        keys.map((key) => ({ id: randomUUID(), key, count: 1, lastRequest: Date.now() + 60_000 })),
      )
    const code = await askCode(m, 'delete')
    expect((await deleteRequest(m.headers, { email: m.email, ...code })).status).toBe(200)
    expect(
      await db().select().from(memberRateLimit).where(inArray(memberRateLimit.key, keys)),
    ).toEqual([])
  })

  it('con contraseña: el código basta, borra todo y no deja volver a entrar', async () => {
    const email = freshEmail()
    await registerVerified(auth, mail, email)
    const login = await signIn(auth, email, GOOD_PASSWORD, { ip: freshIp() })
    const cookie = cookieFrom(login, 'ta-session')!
    const headers = new Headers({ cookie })
    const [owner] = await db().select().from(member).where(eq(member.email, email))
    created.push(owner!.id)
    const m: Seeded = {
      id: owner!.id,
      email,
      name: owner!.name,
      profileId: randomUUID(),
      profileName: '',
      headers,
    }
    // El alta no crea perfil; el miembro que guarda progreso recibe el provisional.
    m.profileId = (await ensureDefaultProfile(owner!.id, db())).id
    const other = await seedMember('del-pass-other')
    const otherBefore = await rowsOf(other)

    // Mayúsculas y espacios del correo escrito no cuentan.
    const code = await askCode(m, 'delete')
    const done = await deleteRequest(headers, { email: `  ${email.toUpperCase()} `, ...code })
    expect(done.status).toBe(200)
    expect(await done.json()).toEqual({ deleted: true })
    const cleared = done.headers.getSetCookie().join('\n')
    expect(cleared).toMatch(/ta-session=;[^\n]*Max-Age=0/)
    // El indicio de sesión (SA-12) se va con ella: la página siguiente ya no pregunta.
    expect(cleared).toMatch(/^ta-member=; Path=\/; Max-Age=0/m)
    expect(await rowsOf(m)).toEqual({
      member: 0,
      sessions: 0,
      accounts: 0,
      profiles: 0,
      progress: 0,
      entitlements: 0,
      avatars: 0,
      verifications: 0,
      rateLimits: 0,
    })
    expect(await rowsOf(other)).toEqual(otherBefore)

    // Entrar con las mismas credenciales ya no funciona.
    const again = await signIn(auth, email, GOOD_PASSWORD, { ip: freshIp() })
    expect(again.status).toBe(401)
  })

  it('sin contraseña (solo Google): el código borra todo y deja intacto a otro miembro', async () => {
    const m = await seedMember('del-social')
    const other = await seedMember('del-social-other')
    const otherCode = await askCode(other, 'delete')
    const otherBefore = await rowsOf(other)
    const before = await rowsOf(m)
    expect(before).toMatchObject({
      member: 1,
      accounts: 1,
      profiles: 1,
      progress: 2,
      entitlements: 1,
      avatars: 1,
    })
    expect(before.verifications).toBeGreaterThanOrEqual(2)

    // Un código de exportar sin gastar también se va con la cuenta.
    await askCode(m, 'export')
    const response = await deleteWithCode(m)
    expect(response.status).toBe(200)
    expect(await rowsOf(m)).toEqual({
      member: 0,
      sessions: 0,
      accounts: 0,
      profiles: 0,
      progress: 0,
      entitlements: 0,
      avatars: 0,
      verifications: 0,
      rateLimits: 0,
    })
    expect(await codeLeftovers(m.id)).toEqual({ rows: 0, limits: 0 })
    expect(await rowsOf(other)).toEqual(otherBefore)
    expect((await codeLeftovers(other.id)).rows).toBe(1)
    expect((await deleteRequest(other.headers, { email: other.email, ...otherCode })).status).toBe(
      200,
    )
  })

  it('no borra la verificación de otro miembro cuyo correo contiene el nuestro', async () => {
    const m = await seedMember('del-substr')
    const tail = m.email.slice(1)
    const neighbour = `x${m.email}`
    const keep = randomUUID()
    const own = randomUUID()
    await db()
      .insert(memberVerification)
      .values([
        {
          id: keep,
          identifier: `oauth-state-${randomUUID()}`,
          value: JSON.stringify({ email: neighbour, link: { email: neighbour, userId: 'otro' } }),
          expiresAt: new Date(Date.now() + 600_000),
        },
        {
          id: own,
          identifier: `oauth-state-${randomUUID()}`,
          value: JSON.stringify({ link: { email: m.email.toUpperCase(), userId: m.id } }),
          expiresAt: new Date(Date.now() + 600_000),
        },
      ])
    expect(tail.length).toBeLessThan(neighbour.length)
    expect((await deleteWithCode(m)).status).toBe(200)
    const left = await db()
      .select({ id: memberVerification.id })
      .from(memberVerification)
      .where(inArray(memberVerification.id, [keep, own]))
    expect(left.map((row) => row.id)).toEqual([keep])
    await db().delete(memberVerification).where(eq(memberVerification.id, keep))
  })

  it('la respuesta caduca también la cookie ta-session-data', async () => {
    const m = await seedMember('del-cookies')
    const response = await deleteWithCode(m)
    const cleared = response.headers.getSetCookie().join('\n')
    for (const name of ['ta-session', 'ta-session-data', 'ta-dont-remember']) {
      expect(cleared).toMatch(new RegExp(`${name}=;[^\\n]*Max-Age=0`))
      expect(cleared).toMatch(new RegExp(`__Secure-${name}=;[^\\n]*Max-Age=0`))
    }
  })

  it('repetir la petición tras borrar contesta como sin sesión, no con 500', async () => {
    const m = await seedMember('del-retry')
    const body = { email: m.email, ...(await askCode(m, 'delete')) }
    expect((await deleteRequest(m.headers, body)).status).toBe(200)
    const retry = await deleteRequest(m.headers, body)
    expect(retry.status).toBe(401)
    expect(retry.headers.getSetCookie().join('\n')).toMatch(/ta-session=;[^\n]*Max-Age=0/)
    expect((await exportRequest(m.headers, {})).status).toBe(401)
    expect((await codeRequest(m.headers, { action: 'export' })).status).toBe(401)
  })

  it('limita los intentos', async () => {
    const m = await seedMember('del-rate')
    for (let i = 0; i < 5; i++) {
      expect((await deleteRequest(m.headers, { email: 'otro@torrentearcano.test' })).status).toBe(
        400,
      )
    }
    const limited = await deleteWithCode(m)
    expect(limited.status).toBe(429)
    expect((await rowsOf(m)).member).toBe(1)
  })

  it('rechaza cuerpos que no son JSON de objeto, y los grandes sin leerlos enteros', async () => {
    const m = await seedMember('del-body')
    const headers = new Headers(m.headers)
    headers.set('origin', ORIGIN)
    const plain = await handleDeletePost(
      new Request(DELETE_URL, { method: 'POST', headers, body: 'hola' }),
      deps(),
    )
    expect(plain.status).toBe(415)
    expect((await deleteRequest(m.headers, [])).status).toBe(400)
    expect((await deleteRequest(m.headers, { email: 5 })).status).toBe(400)
    const big = await deleteRequest(m.headers, { email: m.email, pad: 'x'.repeat(8 * 1024) })
    expect(big.status).toBe(413)
    expect(await big.json()).toEqual({ error: 'too_large' })
    expect((await rowsOf(m)).member).toBe(1)
  })
})

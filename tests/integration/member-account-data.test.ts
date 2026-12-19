import { randomUUID } from 'node:crypto'

import { eq, inArray, sql } from '@payloadcms/db-postgres/drizzle'
import type { Payload } from 'payload'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest'

import { REAUTH_WINDOW_MS, handleDeletePost, handleExportGet } from '@/lib/members/account-http'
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
  type HarnessAuth,
} from './fixtures/member-auth-harness'
import { saveAvatar } from '@/lib/members/avatar'
import { ensureDefaultProfile } from '@/lib/members/profiles'

import { startPayload } from './payload'

// AUTH-11. La exportación y el borrado de la cuenta contra los manejadores de verdad y un
// Postgres de verdad. Cada prueba crea sus miembros y los deja limpios.
let payload: Payload
let auth: HarnessAuth
let network: ReturnType<typeof fakeNetwork>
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

const EXPORT_URL = `${ORIGIN}/api/cuenta/exportar`
const DELETE_URL = `${ORIGIN}/api/cuenta/borrar`

function exportRequest(headers: Headers | undefined) {
  return handleExportGet(new Request(EXPORT_URL, { headers }), deps())
}

function deleteRequest(
  headers: Headers | undefined,
  body: unknown,
  extra: { origin?: string | null; now?: () => number } = {},
) {
  const out = new Headers(headers)
  out.set('content-type', 'application/json')
  const origin = extra.origin === undefined ? ORIGIN : extra.origin
  if (origin) out.set('origin', origin)
  return handleDeletePost(
    new Request(DELETE_URL, {
      method: 'POST',
      headers: out,
      body: JSON.stringify(body),
    }),
    { ...deps(), now: extra.now },
  )
}

beforeAll(async () => {
  payload = await startPayload()
  auth = authFor(payload)
})
beforeEach(() => {
  process.env.MEMBERS_ENABLED = '1'
  network = fakeNetwork()
})
afterEach(() => {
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
  }
})

describe('GET /api/cuenta/exportar', () => {
  it('responde 404 con las cuentas apagadas y 401 sin sesión', async () => {
    const m = await seedMember('exp-off')
    delete process.env.MEMBERS_ENABLED
    expect((await exportRequest(m.headers)).status).toBe(404)
    process.env.MEMBERS_ENABLED = '1'
    expect((await exportRequest(undefined)).status).toBe(401)
  })

  it('devuelve un JSON adjunto, sin caché, con los datos del miembro', async () => {
    const m = await seedMember('exp')
    const response = await exportRequest(m.headers)
    expect(response.status).toBe(200)
    expect(response.headers.get('content-type')).toMatch(/^application\/json/)
    expect(response.headers.get('content-disposition')).toMatch(
      /^attachment; filename="torrente-arcano-mis-datos-\d{4}-\d{2}-\d{2}\.json"$/,
    )
    expect(response.headers.get('cache-control')).toBe('private, no-store')

    const data = (await response.json()) as ExportedData
    expect(data.version).toBe(4)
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
    const text = await (await exportRequest(m.headers)).text()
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
    const text = await (await exportRequest(m.headers)).text()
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
      'commentReports',
      'comments',
      'devices',
      'entitlements',
      'exportedAt',
      'groups',
      'linkedProviders',
      'member',
      'profiles',
      'savedGuides',
      'sessions',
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
      'name',
      'notes',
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
    const text = await (await exportRequest(mine.headers)).text()
    for (const foreign of [other.id, other.email, other.name, other.profileName, other.profileId]) {
      expect(text).not.toContain(foreign)
    }
  })

  it('limita las descargas por miembro', async () => {
    const m = await seedMember('exp-rate')
    for (let i = 0; i < 5; i++) expect((await exportRequest(m.headers)).status).toBe(200)
    const limited = await exportRequest(m.headers)
    expect(limited.status).toBe(429)
    expect(limited.headers.get('retry-after')).toBeTruthy()
  })
})

describe('POST /api/cuenta/borrar', () => {
  it('responde 404 apagadas, 403 sin Origin (o con otro) y 401 sin sesión', async () => {
    const m = await seedMember('del-guards')
    delete process.env.MEMBERS_ENABLED
    expect((await deleteRequest(m.headers, { email: m.email })).status).toBe(404)
    process.env.MEMBERS_ENABLED = '1'
    expect((await deleteRequest(m.headers, { email: m.email }, { origin: null })).status).toBe(403)
    expect(
      (await deleteRequest(m.headers, { email: m.email }, { origin: 'https://otro.example' }))
        .status,
    ).toBe(403)
    expect((await deleteRequest(undefined, { email: m.email })).status).toBe(401)
    expect((await rowsOf(m)).member).toBe(1)
  })

  it('con otro correo escrito no borra nada (400 email_mismatch)', async () => {
    const m = await seedMember('del-mismatch')
    const before = await rowsOf(m)
    const response = await deleteRequest(m.headers, { email: 'otro@torrentearcano.test' })
    expect(response.status).toBe(400)
    expect(await response.json()).toEqual({ error: 'email_mismatch' })
    expect(await rowsOf(m)).toEqual(before)
  })

  it('con contraseña: sin ella 400 password_required, mal 403 wrong_password, bien borra todo', async () => {
    const mail = recordEmails()
    try {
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

      const missing = await deleteRequest(headers, { email })
      expect(missing.status).toBe(400)
      expect(await missing.json()).toEqual({ error: 'password_required' })
      const wrong = await deleteRequest(headers, { email, password: 'no-es-la-clave-123' })
      expect(wrong.status).toBe(403)
      expect(await wrong.json()).toEqual({ error: 'wrong_password' })
      expect((await rowsOf(m)).member).toBe(1)

      // Mayúsculas y espacios del correo escrito no cuentan.
      const done = await deleteRequest(headers, {
        email: `  ${email.toUpperCase()} `,
        password: GOOD_PASSWORD,
      })
      expect(done.status).toBe(200)
      expect(await done.json()).toEqual({ deleted: true })
      const cleared = done.headers.getSetCookie().join('\n')
      expect(cleared).toMatch(/ta-session=;[^\n]*Max-Age=0/)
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
    } finally {
      mail.stop()
    }
  })

  it('sin contraseña (solo Google): una sesión fresca borra todo y deja intacto a otro miembro', async () => {
    const m = await seedMember('del-social')
    const other = await seedMember('del-social-other')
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

    const response = await deleteRequest(m.headers, { email: m.email })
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
    expect(await rowsOf(other)).toEqual(otherBefore)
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
    expect((await deleteRequest(m.headers, { email: m.email })).status).toBe(200)
    const left = await db()
      .select({ id: memberVerification.id })
      .from(memberVerification)
      .where(inArray(memberVerification.id, [keep, own]))
    expect(left.map((row) => row.id)).toEqual([keep])
    await db().delete(memberVerification).where(eq(memberVerification.id, keep))
  })

  it('la respuesta caduca también la cookie ta-session-data', async () => {
    const m = await seedMember('del-cookies')
    const response = await deleteRequest(m.headers, { email: m.email })
    const cleared = response.headers.getSetCookie().join('\n')
    for (const name of ['ta-session', 'ta-session-data', 'ta-dont-remember']) {
      expect(cleared).toMatch(new RegExp(`${name}=;[^\\n]*Max-Age=0`))
      expect(cleared).toMatch(new RegExp(`__Secure-${name}=;[^\\n]*Max-Age=0`))
    }
  })

  it('sin contraseña y con la sesión de hace más de 10 minutos pide entrar otra vez', async () => {
    const m = await seedMember('del-stale')
    const base = Date.now()
    const response = await deleteRequest(
      m.headers,
      { email: m.email },
      { now: () => base + REAUTH_WINDOW_MS + 60_000 },
    )
    expect(response.status).toBe(403)
    expect(await response.json()).toEqual({ error: 'reauth_required' })
    expect((await rowsOf(m)).member).toBe(1)
  })

  it('repetir la petición tras borrar contesta como sin sesión, no con 500', async () => {
    const m = await seedMember('del-retry')
    expect((await deleteRequest(m.headers, { email: m.email })).status).toBe(200)
    const retry = await deleteRequest(m.headers, { email: m.email })
    expect(retry.status).toBe(401)
    expect(retry.headers.getSetCookie().join('\n')).toMatch(/ta-session=;[^\n]*Max-Age=0/)
    expect((await exportRequest(m.headers)).status).toBe(401)
  })

  it('limita los intentos (adivinar la contraseña)', async () => {
    const m = await seedMember('del-rate')
    for (let i = 0; i < 5; i++) {
      expect((await deleteRequest(m.headers, { email: 'otro@torrentearcano.test' })).status).toBe(
        400,
      )
    }
    const limited = await deleteRequest(m.headers, { email: m.email })
    expect(limited.status).toBe(429)
    expect((await rowsOf(m)).member).toBe(1)
  })

  it('rechaza cuerpos que no son JSON de objeto', async () => {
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
    expect((await rowsOf(m)).member).toBe(1)
  })
})

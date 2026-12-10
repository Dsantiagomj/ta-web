import { randomInt } from 'node:crypto'

import { sql } from '@payloadcms/db-postgres'
import type { Payload } from 'payload'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest'

import { GET as getMe } from '@/app/(frontend)/api/me/route'
import { MEMBER_SESSION_COOKIE } from '@/lib/members/auth'

import {
  ORIGIN,
  SECRET,
  authFor,
  cookieFrom,
  fakeNetwork,
  freshEmail,
  oauthCallback,
  postJson,
  recordEmails,
  registerVerified,
  signIn,
} from './fixtures/member-auth-harness'
import { startPayload } from './payload'

// AUTH-12: el OAuth «simulado en la frontera del proveedor» de punta a punta, sin navegador:
// Google entra, Discord se enlaza desde /cuenta con la sesión abierta, y en los dos casos la
// sesión llega a /api/me y se cierra con /sign-out. Lo que decide a quién se enlaza o se
// rechaza está en member-social.test.ts; aquí, lo que ocurre con la sesión que resulta.
let payload: Payload
let auth: ReturnType<typeof authFor>
let mail: ReturnType<typeof recordEmails>
let network: ReturnType<typeof fakeNetwork>
const previous = {
  flag: process.env.MEMBERS_ENABLED,
  secret: process.env.BETTER_AUTH_SECRET,
  url: process.env.BETTER_AUTH_URL,
}

beforeAll(async () => {
  // /api/me lee la instancia de la app: mismas variables que la de la prueba.
  process.env.BETTER_AUTH_SECRET = SECRET
  process.env.BETTER_AUTH_URL = ORIGIN
  payload = await startPayload()
  auth = authFor(payload, {
    GOOGLE_CLIENT_ID: 'google-id',
    GOOGLE_CLIENT_SECRET: 'google-secret',
    DISCORD_CLIENT_ID: 'discord-id',
    DISCORD_CLIENT_SECRET: 'discord-secret',
  })
})

beforeEach(() => {
  process.env.MEMBERS_ENABLED = '1'
  mail = recordEmails()
  network = fakeNetwork()
})

afterEach(() => {
  mail.stop()
  network.restore()
  if (previous.flag === undefined) delete process.env.MEMBERS_ENABLED
  else process.env.MEMBERS_ENABLED = previous.flag
})

afterAll(async () => {
  for (const [name, value] of [
    ['BETTER_AUTH_SECRET', previous.secret],
    ['BETTER_AUTH_URL', previous.url],
  ] as const) {
    if (value === undefined) delete process.env[name]
    else process.env[name] = value
  }
})

// Un id de proveedor distinto cada vez: la base se reutiliza entre ejecuciones.
const freshId = () => String(randomInt(1, 2 ** 31) * 1_000_003 + randomInt(1_000_000))

const sessionsOf = async (email: string) =>
  (
    (
      await payload.db.drizzle.execute(sql`
        SELECT count(*)::int AS n FROM member_session s JOIN member m ON m.id = s.user_id
        WHERE m.email = ${email}`)
    ).rows[0] as { n: number }
  ).n

const getSession = (cookie: string) =>
  auth.handler(new Request(`${ORIGIN}/api/auth/get-session`, { headers: { cookie } }))

const me = async (cookie: string) =>
  (await getMe(new Request(`${ORIGIN}/api/me`, { headers: { cookie } }))).json()

const signOut = (cookie: string) =>
  postJson(auth, '/sign-out', {}, { captcha: null, headers: { cookie } })

describe('entrar con Google', () => {
  it('la sesión llega a /api/me como Cuenta gratis y /sign-out la cierra', async () => {
    const email = freshEmail()
    const callback = await oauthCallback(auth, network, 'google', {
      id: freshId(),
      email,
      verified: true,
      name: 'Aventurera de Google',
    })
    const cookie = cookieFrom(callback, MEMBER_SESSION_COOKIE)!
    expect(cookie).toBeDefined()
    expect(await sessionsOf(email)).toBe(1)

    expect((await (await getSession(cookie)).json()).user).toMatchObject({ email })
    expect(await me(cookie)).toMatchObject({ signedIn: true, email, premium: false, plan: 'free' })

    const out = await signOut(cookie)
    expect(out.status).toBe(200)
    expect(await sessionsOf(email)).toBe(0)
    expect(await (await getSession(cookie)).json()).toBeNull()
    expect(await me(cookie)).toEqual({ signedIn: false })
  })

  it('sin red real: ninguna petición salió a una dirección que no sea la del proveedor', async () => {
    await oauthCallback(auth, network, 'google', {
      id: freshId(),
      email: freshEmail(),
      verified: true,
    })
    expect(
      network.requested.every((url) => /^https:\/\/(oauth2\.googleapis\.com)\//.test(url)),
    ).toBe(true)
  })
})

describe('enlazar Discord desde /cuenta', () => {
  it('con la sesión abierta enlaza, la sesión sigue y sale con /sign-out', async () => {
    const email = freshEmail()
    await registerVerified(auth, mail, email)
    const cookie = cookieFrom(await signIn(auth, email), MEMBER_SESSION_COOKIE)!

    const linked = await oauthCallback(
      auth,
      network,
      'discord',
      { id: freshId(), email, verified: true, name: 'discord-de-la-prueba' },
      { cookie },
    )
    expect(linked.headers.get('location')).toContain('/cuenta')

    const accounts = (
      await payload.db.drizzle.execute(sql`
      SELECT a.provider_id FROM member_account a JOIN member m ON m.id = a.user_id
      WHERE m.email = ${email} ORDER BY a.provider_id`)
    ).rows as { provider_id: string }[]
    expect(accounts.map((row) => row.provider_id)).toEqual(['credential', 'discord'])
    expect(await me(cookie)).toMatchObject({ signedIn: true, email })

    expect((await signOut(cookie)).status).toBe(200)
    expect(await (await getSession(cookie)).json()).toBeNull()
    expect(await me(cookie)).toEqual({ signedIn: false })
  })
})

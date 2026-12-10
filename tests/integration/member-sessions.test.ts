import { randomUUID } from 'node:crypto'

import { testUtils } from 'better-auth/plugins'
import { sql } from '@payloadcms/db-postgres'
import type { Payload } from 'payload'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest'

import {
  MEMBER_SESSION_COOKIE,
  SESSION_COOKIE_CACHE_SECONDS,
  SESSION_EXPIRES_IN_SECONDS,
  createMemberAuth,
} from '@/lib/members/auth'

import {
  authFor as appAuthFor,
  cookieFrom,
  fakeNetwork,
  freshEmail,
  freshIp,
  recordEmails,
  registerVerified,
  signIn,
} from './fixtures/member-auth-harness'
import { startPayload } from './payload'

// Las sesiones de miembros (AUTH-7): cookie `ta-session` solo para este host, HttpOnly,
// SameSite=Lax y Secure con https; 30 días que se renuevan con el uso; la lista de sesiones
// de /cuenta y «cerrar sesión en todas partes». Se prueban contra el handler de Better Auth
// con las mismas opciones que la app, más el plugin de pruebas para crear sesiones.
const SECRET = 'secreto-de-pruebas-de-integracion-de-miembros-0123456789'
const ORIGIN = 'http://localhost:3000'

let payload: Payload

function authFor(baseURL: string) {
  return createMemberAuth(payload.db.drizzle, {
    env: { BETTER_AUTH_SECRET: SECRET, BETTER_AUTH_URL: baseURL },
    plugins: [testUtils()],
  })
}

type TestAuth = ReturnType<typeof authFor>

async function newMember(auth: TestAuth) {
  const { test } = await auth.$context
  const id = randomUUID()
  return test.saveUser(
    test.createUser({ id, email: `miembro-${id}@torrentearcano.test`, name: 'Miembro' }),
  )
}

function call(auth: TestAuth, path: string, headers: Headers, method = 'GET') {
  const request = new Request(`${ORIGIN}/api/auth${path}`, {
    method,
    headers: method === 'POST' ? withOrigin(headers) : headers,
    body: method === 'POST' ? '{}' : undefined,
  })
  return auth.handler(request)
}

function withOrigin(headers: Headers) {
  const out = new Headers(headers)
  out.set('origin', ORIGIN)
  out.set('content-type', 'application/json')
  return out
}

beforeAll(async () => {
  payload = await startPayload()
})

afterAll(async () => {
  await payload.destroy()
})

describe('sesiones de miembros', () => {
  it('la cookie es ta-session, HttpOnly, SameSite=Lax y sin Domain; con https, __Secure- y Secure', async () => {
    const local = authFor('http://localhost:3000')
    const member = await newMember(local)
    const [plain] = await (await local.$context).test.getCookies({ userId: member.id })
    expect(plain).toMatchObject({ name: MEMBER_SESSION_COOKIE, httpOnly: true, sameSite: 'Lax' })
    expect(plain!.secure).toBeFalsy()

    const site = authFor('https://www.torrentearcano.com')
    const [secure] = await (await site.$context).test.getCookies({ userId: member.id })
    expect(secure).toMatchObject({
      name: `__Secure-${MEMBER_SESSION_COOKIE}`,
      httpOnly: true,
      secure: true,
      sameSite: 'Lax',
    })

    const { authCookies } = await site.$context
    expect(authCookies.sessionToken.attributes.domain).toBeUndefined()
  })

  it('una sesión dura 30 días y la caché de la cookie 5 minutos', async () => {
    const auth = authFor(ORIGIN)
    const member = await newMember(auth)
    const before = Date.now()
    const { session } = await (await auth.$context).test.login({ userId: member.id })

    const lasts = new Date(session.expiresAt).getTime() - before
    expect(Math.round(lasts / 1000 / 60)).toBe(SESSION_EXPIRES_IN_SECONDS / 60)
    expect(SESSION_EXPIRES_IN_SECONDS).toBe(30 * 24 * 60 * 60)
    expect(SESSION_COOKIE_CACHE_SECONDS).toBe(5 * 60)
    expect((await auth.$context).options.session?.cookieCache).toMatchObject({
      enabled: true,
      maxAge: SESSION_COOKIE_CACHE_SECONDS,
    })
  })

  it('con la cookie, get-session devuelve al miembro; sin ella, nada', async () => {
    const auth = authFor(ORIGIN)
    const member = await newMember(auth)
    const { headers } = await (await auth.$context).test.login({ userId: member.id })

    const signedIn = await call(auth, '/get-session', headers)
    expect(signedIn.status).toBe(200)
    expect((await signedIn.json()).user).toMatchObject({ id: member.id })

    const anonymous = await call(auth, '/get-session', new Headers())
    expect(await anonymous.json()).toBeNull()
  })

  it('lista sus sesiones y «cerrar sesión en todas partes» las cierra todas', async () => {
    const auth = authFor(ORIGIN)
    const member = await newMember(auth)
    const { test } = await auth.$context
    const laptop = await test.login({ userId: member.id })
    const phone = await test.login({ userId: member.id })

    const listed = await call(auth, '/list-sessions', laptop.headers)
    expect(listed.status).toBe(200)
    const sessions = (await listed.json()) as { token: string }[]
    expect(sessions.map((session) => session.token).sort()).toEqual(
      [laptop.token, phone.token].sort(),
    )

    const revoked = await call(auth, '/revoke-sessions', laptop.headers, 'POST')
    expect(revoked.status).toBe(200)

    expect(await (await call(auth, '/get-session', phone.headers)).json()).toBeNull()
    expect(await (await call(auth, '/get-session', laptop.headers)).json()).toBeNull()
  })

  it('una petición que cambia algo desde otro origen se rechaza', async () => {
    const auth = authFor(ORIGIN)
    const member = await newMember(auth)
    const { headers } = await (await auth.$context).test.login({ userId: member.id })
    const foreign = withOrigin(headers)
    foreign.set('origin', 'https://otro-sitio.example')

    const response = await auth.handler(
      new Request(`${ORIGIN}/api/auth/revoke-sessions`, {
        method: 'POST',
        headers: foreign,
        body: '{}',
      }),
    )

    expect(response.status).toBe(403)
    expect(await (await call(auth, '/get-session', headers)).json()).not.toBeNull()
  })
})

// AUTH-7 (seguimiento, movido a AUTH-3 porque tocan auth.ts): las cookies auxiliares de
// Better Auth, la renovación de la sesión con el uso y de dónde sale la IP guardada.
describe('sesiones de miembros: cookies auxiliares, renovación e IP', () => {
  let mail: ReturnType<typeof recordEmails>
  let network: ReturnType<typeof fakeNetwork>

  beforeEach(() => {
    mail = recordEmails()
    network = fakeNetwork()
  })

  afterEach(() => {
    mail.stop()
    network.restore()
  })

  async function memberWithPassword() {
    const auth = appAuthFor(payload)
    const email = freshEmail()
    await registerVerified(auth, mail, email)
    return { auth, email }
  }

  async function storedSession(email: string) {
    const result = await payload.db.drizzle.execute(sql`
      SELECT s.token, s.ip_address, s.expires_at FROM member_session s
      JOIN member m ON m.id = s.user_id WHERE m.email = ${email} ORDER BY s.created_at DESC LIMIT 1`)
    return result.rows[0] as { token: string; ip_address: string | null; expires_at: Date }
  }

  it('al entrar, la caché de la sesión es ta-session-data y «no recordarme» es ta-dont-remember', async () => {
    const { auth, email } = await memberWithPassword()

    const normal = await signIn(auth, email)
    const names = normal.headers.getSetCookie().map((line) => line.split('=')[0])
    expect(names).toContain('ta-session-data')
    expect(names.filter((name) => name?.includes('better-auth'))).toEqual([])

    const request = new Request('http://localhost:3000/api/auth/sign-in/email', {
      method: 'POST',
      headers: {
        origin: 'http://localhost:3000',
        'content-type': 'application/json',
        // Su propia IP: sin ella contaría en el contador compartido de 127.0.0.1.
        'cf-connecting-ip': freshIp(),
      },
      body: JSON.stringify({ email, password: 'una-clave-larga-y-limpia-7', rememberMe: false }),
    })
    const remembered = await auth.handler(request)
    expect(remembered.status).toBe(200)
    expect(cookieFrom(remembered, 'ta-dont-remember')).toBeDefined()
    expect(
      remembered.headers.getSetCookie().filter((line) => line.includes('better-auth')),
    ).toEqual([])
  })

  it('una sesión con más de un día sin renovarse se alarga otros 30 al usarse; una reciente no', async () => {
    const { auth, email } = await memberWithPassword()
    const signedIn = await signIn(auth, email)
    const cookie = cookieFrom(signedIn, MEMBER_SESSION_COOKIE)!
    const day = 24 * 60 * 60 * 1000
    const session = await storedSession(email)

    // Recién creada: usarla no mueve la caducidad.
    const fresh = new Date(session.expires_at).getTime()
    await auth.handler(new Request(`${ORIGIN}/api/auth/get-session`, { headers: { cookie } }))
    expect(new Date((await storedSession(email)).expires_at).getTime()).toBe(fresh)

    // Con dos días de edad (le quedan 28), usarla la deja otra vez en 30.
    const aged = new Date(Date.now() + 28 * day)
    await payload.db.drizzle.execute(
      sql`UPDATE member_session SET expires_at = ${aged.toISOString()} WHERE token = ${session.token}`,
    )
    const response = await auth.handler(
      new Request(`${ORIGIN}/api/auth/get-session?disableCookieCache=true`, {
        headers: { cookie },
      }),
    )
    expect(response.status).toBe(200)
    const renewed = new Date((await storedSession(email)).expires_at).getTime()
    expect(renewed).toBeGreaterThan(aged.getTime() + day)
    expect(Math.abs(renewed - (Date.now() + SESSION_EXPIRES_IN_SECONDS * 1000))).toBeLessThan(
      60_000,
    )
  })

  it('la IP guardada sale solo de cf-connecting-ip, nunca de x-forwarded-for', async () => {
    const { auth, email } = await memberWithPassword()

    await signIn(auth, email, undefined, { ip: '203.0.113.7' })
    expect((await storedSession(email)).ip_address).toBe('203.0.113.7')

    // Un cliente que escribe x-forwarded-for no elige la IP de su sesión. Sin cf-connecting-ip
    // la petición cuenta en el contador de 127.0.0.1, que se vacía antes para no dar un 429.
    await payload.db.drizzle.execute(
      sql`DELETE FROM member_rate_limit WHERE key = '127.0.0.1|/sign-in/email'`,
    )
    const first = await storedSession(email)
    const second = await signIn(auth, email, undefined, {
      ip: null,
      headers: { 'x-forwarded-for': '198.51.100.9' },
    })
    expect(second.status).toBe(200)
    const newest = await storedSession(email)
    expect(newest.token).not.toBe(first.token)
    expect(newest.ip_address).not.toBe('198.51.100.9')
  })
})

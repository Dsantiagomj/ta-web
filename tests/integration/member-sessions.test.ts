import { randomUUID } from 'node:crypto'

import { testUtils } from 'better-auth/plugins'
import type { Payload } from 'payload'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import {
  MEMBER_SESSION_COOKIE,
  SESSION_COOKIE_CACHE_SECONDS,
  SESSION_EXPIRES_IN_SECONDS,
  createMemberAuth,
} from '@/lib/members/auth'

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

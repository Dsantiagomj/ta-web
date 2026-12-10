import { randomUUID } from 'node:crypto'

import { REST_GET } from '@payloadcms/next/routes'
import { testUtils } from 'better-auth/plugins'
import type { Payload } from 'payload'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import config from '@payload-config'
import { MEMBER_SESSION_COOKIE, createMemberAuth } from '@/lib/members/auth'

import { startPayload } from './payload'

// Panel y sitio no se mezclan (AUTH-9): la sesión de un miembro no abre nada del panel de
// Payload y la cookie de un usuario del panel no abre ninguna ruta de miembros. Son dos
// sistemas de cuentas con cookies, tablas y secretos propios.
const SECRET = 'secreto-de-pruebas-de-integracion-de-miembros-0123456789'
const ORIGIN = 'http://localhost:3000'

let payload: Payload
let auth: ReturnType<typeof makeAuth>
// Lo que crean las pruebas, para borrarlo al terminar: la base de integración es compartida.
const createdMembers: string[] = []
const createdPanelUsers: string[] = []

function makeAuth() {
  return createMemberAuth(payload.db.drizzle, {
    env: { BETTER_AUTH_SECRET: SECRET, BETTER_AUTH_URL: ORIGIN },
    plugins: [testUtils()],
  })
}

/** Cabecera Cookie de un miembro con sesión válida. */
async function memberCookie(): Promise<Headers> {
  const { test } = await auth.$context
  const id = randomUUID()
  const member = await test.saveUser(
    test.createUser({ id, email: `miembro-${id}@torrentearcano.test`, name: 'Miembro' }),
  )
  createdMembers.push(member.id)
  const { headers } = await test.login({ userId: member.id })
  return headers
}

/** Cabecera Cookie de un usuario del panel con sesión válida. */
async function panelCookie(): Promise<Headers> {
  const email = `admin-${randomUUID()}@torrentearcano.test`
  const password = `clave-${randomUUID()}`
  const user = await payload.create({
    collection: 'users',
    data: { email, password, role: 'admin' },
  })
  createdPanelUsers.push(String(user.id))
  const { token } = await payload.login({ collection: 'users', data: { email, password } })
  expect(token).toBeTruthy()
  return new Headers({ cookie: `payload-token=${token}` })
}

function restGet(path: string, headers: Headers) {
  return REST_GET(config)(new Request(`${ORIGIN}/api${path}`, { headers }), {
    params: Promise.resolve({ slug: path.split('/').filter(Boolean) }),
  })
}

function authCall(path: string, headers: Headers) {
  return auth.handler(new Request(`${ORIGIN}/api/auth${path}`, { headers }))
}

beforeAll(async () => {
  payload = await startPayload()
  auth = makeAuth()
})

afterAll(async () => {
  const { internalAdapter } = await auth.$context
  for (const id of createdMembers) await internalAdapter.deleteUser(id)
  if (createdPanelUsers.length > 0) {
    await payload.delete({
      collection: 'users',
      where: { id: { in: createdPanelUsers } },
      overrideAccess: true,
    })
  }
  await payload.destroy()
})

describe('una sesión de miembro no entra al panel', () => {
  it('la cookie del miembro es ta-session, no la del panel', async () => {
    const headers = await memberCookie()
    expect(headers.get('cookie')).toContain(`${MEMBER_SESSION_COOKIE}=`)
    expect(headers.get('cookie')).not.toContain('payload-token')
  })

  it('/api/users/me no devuelve usuario con la cookie de un miembro', async () => {
    const response = await restGet('/users/me', await memberCookie())
    expect(response.status).toBe(200)
    expect((await response.json()).user).toBeNull()
  })

  it('payload.auth no da usuario con la cookie de un miembro', async () => {
    const result = await payload.auth({ headers: await memberCookie() })
    expect(result.user).toBeNull()
  })

  it('el control de acceso del panel niega a un miembro', async () => {
    const { user } = await payload.auth({ headers: await memberCookie() })
    const access = payload.config.admin.user
    expect(access).toBe('users')
    expect(user).toBeNull()
    // Sin usuario, una lectura con acceso del panel no deja ver ni la lista de usuarios.
    await expect(
      payload.find({ collection: 'users', overrideAccess: false, user }),
    ).rejects.toThrow()
  })

  it('control: la cookie de un usuario del panel sí lo identifica', async () => {
    const result = await payload.auth({ headers: await panelCookie() })
    expect(result.user).toMatchObject({ collection: 'users' })
  })
})

describe('la cookie del panel no abre rutas de miembros', () => {
  it('get-session con payload-token no devuelve sesión', async () => {
    const response = await authCall('/get-session', await panelCookie())
    expect(await response.json()).toBeNull()
  })

  it('list-sessions con payload-token no lista nada', async () => {
    const response = await authCall('/list-sessions', await panelCookie())
    expect(response.status).toBe(401)
  })

  it('control: la cookie de un miembro sí abre get-session', async () => {
    const response = await authCall('/get-session', await memberCookie())
    expect((await response.json()).user).toBeTruthy()
  })
})

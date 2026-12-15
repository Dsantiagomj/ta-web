import { randomInt } from 'node:crypto'

import { sql } from '@payloadcms/db-postgres'
import type { Payload } from 'payload'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest'

import { MEMBER_SESSION_COOKIE } from '@/lib/members/auth'

import {
  ORIGIN,
  authFor,
  cookieFrom,
  fakeNetwork,
  follow,
  freshEmail,
  oauthCallback,
  postJson,
  recordEmails,
  registerVerified,
  signIn,
} from './fixtures/member-auth-harness'
import { startPayload } from './payload'

// UX-3, Perfil (S1, S3): lo que la pestaña /cuenta pide a /api/auth/* y los códigos de error
// que su pantalla traduce, contra Better Auth con las opciones de la app. Si Better Auth cambia
// uno de estos contratos, la pantalla dejaría de explicar el fallo: esta prueba lo avisa.
let payload: Payload
let auth: ReturnType<typeof authFor>
let mail: ReturnType<typeof recordEmails>
let network: ReturnType<typeof fakeNetwork>

const PASSWORD = 'una-clave-larga-y-limpia-7'
const NEW_PASSWORD = 'otra-clave-larga-y-limpia-8'

beforeAll(async () => {
  payload = await startPayload()
  auth = authFor(payload, {
    GOOGLE_CLIENT_ID: 'google-id',
    GOOGLE_CLIENT_SECRET: 'google-secreto',
    DISCORD_CLIENT_ID: 'discord-id',
    DISCORD_CLIENT_SECRET: 'discord-secreto',
  })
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

async function member() {
  const email = freshEmail()
  await registerVerified(auth, mail, email, PASSWORD)
  const response = await signIn(auth, email, PASSWORD)
  return { email, cookie: cookieFrom(response, MEMBER_SESSION_COOKIE)! }
}

const accountsOf = async (cookie: string) =>
  (await (await follow(auth, `${ORIGIN}/api/auth/list-accounts`, { cookie })).json()) as {
    id: string
    providerId: string
  }[]

describe('nombre', () => {
  it('update-user cambia el nombre y get-session lo devuelve', async () => {
    const { cookie } = await member()
    const updated = await postJson(
      auth,
      '/update-user',
      { name: 'Mariana' },
      {
        captcha: null,
        headers: { cookie },
      },
    )
    expect(updated.status).toBe(200)
    const session = await follow(auth, `${ORIGIN}/api/auth/get-session?disableCookieCache=true`, {
      cookie,
    })
    expect((await session.json()).user.name).toBe('Mariana')
  })
})

describe('contraseña', () => {
  it('con la actual equivocada responde INVALID_PASSWORD y no cierra nada', async () => {
    const { cookie } = await member()
    const response = await postJson(
      auth,
      '/change-password',
      { currentPassword: 'equivocada-123', newPassword: NEW_PASSWORD, revokeOtherSessions: true },
      { captcha: null, headers: { cookie } },
    )
    expect(response.status).toBe(400)
    expect((await response.json()).code).toBe('INVALID_PASSWORD')
  })

  it('cambia la clave y cierra las sesiones de los demás dispositivos', async () => {
    const { email, cookie } = await member()
    const other = cookieFrom(await signIn(auth, email, PASSWORD), MEMBER_SESSION_COOKIE)!
    const changed = await postJson(
      auth,
      '/change-password',
      { currentPassword: PASSWORD, newPassword: NEW_PASSWORD, revokeOtherSessions: true },
      { captcha: null, headers: { cookie } },
    )
    expect(changed.status).toBe(200)

    const stillIn = (cookieValue: string) =>
      follow(auth, `${ORIGIN}/api/auth/get-session?disableCookieCache=true`, {
        cookie: cookieValue,
      }).then((r) => r.json())
    expect(await stillIn(other)).toBeNull()
    expect((await signIn(auth, email, NEW_PASSWORD)).status).toBe(200)
  })
})

describe('cuentas vinculadas', () => {
  it('list-accounts de un miembro con clave devuelve solo credential', async () => {
    const { cookie } = await member()
    expect((await accountsOf(cookie)).map((a) => a.providerId)).toEqual(['credential'])
  })

  it('desde /cuenta enlaza Discord, lo lista, lo desvincula, y la última forma de entrar no se puede quitar', async () => {
    const { email, cookie } = await member()
    const linked = await oauthCallback(
      auth,
      network,
      'discord',
      { id: String(randomInt(1e9, 2e9)), email, verified: true },
      { cookie },
    )
    expect(linked.status).toBe(302)
    expect(new URL(linked.headers.get('location')!, ORIGIN).pathname).toBe('/cuenta')
    expect((await accountsOf(cookie)).map((a) => a.providerId).sort()).toEqual([
      'credential',
      'discord',
    ])

    const rows = await accountsOf(cookie)
    const idOf = (providerId: string) => rows.find((a) => a.providerId === providerId)!.id
    const unlinked = await postJson(
      auth,
      '/unlink-account',
      { accountId: idOf('discord') },
      { captcha: null, headers: { cookie } },
    )
    expect(unlinked.status).toBe(200)
    expect((await accountsOf(cookie)).map((a) => a.providerId)).toEqual(['credential'])

    const last = await postJson(
      auth,
      '/unlink-account',
      { accountId: idOf('credential') },
      { captcha: null, headers: { cookie } },
    )
    expect(last.status).toBe(400)
    expect((await last.json()).code).toBe('FAILED_TO_UNLINK_LAST_ACCOUNT')
    expect((await accountsOf(cookie)).map((a) => a.providerId)).toEqual(['credential'])
  })

  it('con una sesión de más de un día, desvincular responde SESSION_NOT_FRESH y no quita nada', async () => {
    const { email, cookie } = await member()
    const profile = { id: String(randomInt(1e9, 2e9)), email, verified: true }
    await oauthCallback(auth, network, 'discord', profile, { cookie })
    await payload.db.drizzle.execute(sql`
      UPDATE member_session SET created_at = now() - interval '2 days'
      WHERE user_id = (SELECT id FROM member WHERE email = ${email})`)
    const discord = (await accountsOf(cookie)).find((a) => a.providerId === 'discord')!

    const response = await postJson(
      auth,
      '/unlink-account',
      { accountId: discord.id },
      { captcha: null, headers: { cookie } },
    )
    expect(response.status).toBe(403)
    expect((await response.json()).code).toBe('SESSION_NOT_FRESH')
    expect(await accountsOf(cookie)).toHaveLength(2)
  })

  it('link-social con la sesión abierta devuelve la URL del proveedor', async () => {
    const { cookie } = await member()
    const response = await postJson(
      auth,
      '/link-social',
      { provider: 'google', callbackURL: '/cuenta', errorCallbackURL: '/cuenta' },
      { captcha: null, headers: { cookie } },
    )
    expect(response.status).toBe(200)
    const { url } = (await response.json()) as { url: string }
    expect(new URL(url).hostname).toBe('accounts.google.com')
  })

  it('un Discord de otro miembro no se vincula y vuelve con ?error=', async () => {
    const first = await member()
    const second = await member()
    const profile = { id: String(randomInt(1e9, 2e9)), email: first.email, verified: true }
    expect(
      (await oauthCallback(auth, network, 'discord', profile, { cookie: first.cookie })).status,
    ).toBe(302)

    const clash = await oauthCallback(
      auth,
      network,
      'discord',
      { ...profile, email: second.email },
      {
        cookie: second.cookie,
      },
    )
    const back = new URL(clash.headers.get('location')!, ORIGIN)
    expect(back.searchParams.get('error')).toBe('account_already_linked_to_different_user')
  })
})

describe('correo', () => {
  it('change-email avisa primero al correo actual, que no cambia, y no escribe al nuevo', async () => {
    const { email, cookie } = await member()
    const newEmail = freshEmail()
    const asked = await postJson(
      auth,
      '/change-email',
      { newEmail, callbackURL: '/cuenta' },
      { captcha: null, headers: { cookie } },
    )
    expect(asked.status).toBe(200)
    expect(mail.to(email, 'change-email-confirm')).toHaveLength(1)
    expect(mail.to(newEmail)).toHaveLength(0)
    const result = await payload.db.drizzle.execute(
      sql`SELECT email FROM member WHERE email IN (${email}, ${newEmail})`,
    )
    expect(result.rows).toEqual([{ email }])
  })
})

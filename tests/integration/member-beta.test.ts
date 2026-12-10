import { sql } from '@payloadcms/db-postgres'
import type { Payload } from 'payload'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest'

import {
  GOOD_PASSWORD,
  ORIGIN,
  authFor,
  fakeNetwork,
  follow,
  freshEmail,
  oauthCallback,
  postJson,
  recordEmails,
  redirectOf,
  registerVerified,
  signIn,
  signUp,
} from './fixtures/member-auth-harness'
import { startPayload } from './payload'

// OPS-3: la beta cerrada. Con `MEMBERS_ENABLED=1` y `MEMBERS_BETA_EMAILS`, solo los de la lista
// se registran, entran y reciben correo; el rechazo es el mismo exista o no la cuenta
// (docs/legacy/security.md, «Beta allowlist»). Todo contra el handler de Better Auth con las
// opciones de la app y una base real; el correo y la red están sustituidos (ver el arnés).
let payload: Payload
let mail: ReturnType<typeof recordEmails>
let network: ReturnType<typeof fakeNetwork>

const PROVIDERS = {
  GOOGLE_CLIENT_ID: 'google-id',
  GOOGLE_CLIENT_SECRET: 'google-secret',
}

const listed = freshEmail()
const stranger = freshEmail()

function open() {
  return authFor(payload, { MEMBERS_ENABLED: '1', ...PROVIDERS })
}

function beta(...emails: string[]) {
  return authFor(payload, {
    MEMBERS_ENABLED: '1',
    MEMBERS_BETA_EMAILS: ` ${emails.join(' , ').toUpperCase()} `,
    ...PROVIDERS,
  })
}

beforeAll(async () => {
  payload = await startPayload()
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

async function rows<T>(query: ReturnType<typeof sql>): Promise<T[]> {
  return (await payload.db.drizzle.execute(query)).rows as T[]
}

async function memberCount(email: string) {
  const [row] = await rows<{ n: number }>(
    sql`SELECT count(*)::int AS n FROM member WHERE email = ${email}`,
  )
  return row!.n
}

async function sessionCount(email: string) {
  const [row] = await rows<{ n: number }>(sql`
    SELECT count(*)::int AS n FROM member_session s JOIN member m ON m.id = s.user_id
    WHERE m.email = ${email}`)
  return row!.n
}

/** Lo observable de una respuesta: estado y cuerpo, sin las cabeceras que cambian cada vez. */
async function look(response: Response) {
  return { status: response.status, body: await response.text() }
}

describe('registro con correo y clave', () => {
  it('un correo fuera de la lista no se registra: no hay miembro ni correo', async () => {
    const response = await signUp(beta(listed), stranger)
    expect(response.status).toBe(403)
    expect(await memberCount(stranger)).toBe(0)
    expect(mail.to(stranger)).toHaveLength(0)
  })

  it('el rechazo es el mismo si ese correo ya tenía cuenta de antes de la lista', async () => {
    const older = freshEmail()
    await registerVerified(open(), mail, older)
    expect(await memberCount(older)).toBe(1)
    mail.messages.length = 0

    const known = await look(await signUp(beta(listed), older))
    const unknown = await look(await signUp(beta(listed), freshEmail()))
    expect(known).toEqual(unknown)
    expect(mail.messages).toHaveLength(0)
  })

  it('un correo de la lista se registra y recibe su enlace, aunque se escriba con otras mayúsculas', async () => {
    const email = freshEmail()
    const response = await signUp(beta(email), email.toUpperCase())
    expect(response.status).toBe(200)
    expect(await memberCount(email)).toBe(1)
    expect(mail.to(email, 'verification')).toHaveLength(1)
  })
})

describe('entrar con Google', () => {
  it('un correo fuera de la lista no crea miembro, cuenta ni sesión', async () => {
    const email = freshEmail()
    const response = await oauthCallback(beta(listed), network, 'google', {
      id: `g-${email}`,
      email,
      verified: true,
    })
    expect(redirectOf(response)?.pathname).toBe('/error')
    expect(await memberCount(email)).toBe(0)
    expect(mail.to(email)).toHaveLength(0)
  })

  it('un miembro de la lista sí se crea', async () => {
    const email = freshEmail()
    const response = await oauthCallback(beta(email), network, 'google', {
      id: `g-${email}`,
      email,
      verified: true,
    })
    expect(redirectOf(response)?.pathname).not.toBe('/error')
    expect(await memberCount(email)).toBe(1)
  })

  it('un miembro anterior a la lista que no está en ella no abre sesión', async () => {
    const email = freshEmail()
    const first = await oauthCallback(open(), network, 'google', {
      id: `g-${email}`,
      email,
      verified: true,
    })
    expect(redirectOf(first)?.pathname).not.toBe('/error')
    // Google trae el correo verificado: el miembro existe y su cuenta de Google también.
    await rows(
      sql`DELETE FROM member_session USING member m WHERE user_id = m.id AND m.email = ${email}`,
    )

    const again = await oauthCallback(beta(listed), network, 'google', {
      id: `g-${email}`,
      email,
      verified: true,
    })
    expect(redirectOf(again)?.pathname).toBe('/error')
    expect(await sessionCount(email)).toBe(0)
  })
})

describe('entrar con correo y clave', () => {
  it('un miembro de antes de la lista que no está en ella no abre sesión, y se ve igual que un desconocido', async () => {
    const older = freshEmail()
    await registerVerified(open(), mail, older)
    expect(await sessionCount(older)).toBe(0)

    const known = await look(await signIn(beta(listed), older))
    const unknown = await look(await signIn(beta(listed), freshEmail()))
    const wrongPassword = await look(await signIn(beta(listed), older, 'otra-clave-larga-1'))
    expect(known.status).toBe(401)
    expect(known).toEqual(unknown)
    expect(known).toEqual(wrongPassword)
    expect(await sessionCount(older)).toBe(0)
  })

  it('el rechazo se parece al de un correo de la lista que no existe', async () => {
    const outside = await look(await signIn(beta(listed), freshEmail()))
    const inside = await look(await signIn(beta(listed), listed))
    expect(outside).toEqual(inside)
  })

  it('un miembro de la lista entra como siempre', async () => {
    const email = freshEmail()
    const auth = beta(email)
    await registerVerified(auth, mail, email)
    const response = await signIn(auth, email)
    expect(response.status).toBe(200)
    expect(await sessionCount(email)).toBe(1)
  })

  it('con la lista encogida, la sesión que ya tenía deja de valer', async () => {
    const email = freshEmail()
    const wide = beta(email)
    await registerVerified(wide, mail, email)
    const login = await signIn(wide, email)
    const cookie = login.headers
      .getSetCookie()
      .map((line) => line.split(';')[0]!)
      .join('; ')
    const ask = (auth: ReturnType<typeof authFor>) =>
      auth.handler(new Request(`${ORIGIN}/api/auth/get-session`, { headers: { cookie } }))

    expect(((await (await ask(wide)).json()) as { user: { email: string } }).user.email).toBe(email)
    expect(await (await ask(beta(listed))).json()).toBeNull()
    // Abierta otra vez, la misma cookie vuelve a valer: no se borró nada.
    expect(((await (await ask(open())).json()) as { user: { email: string } }).user.email).toBe(
      email,
    )
  })
})

describe('correos', () => {
  it('pedir un reinicio o reenviar la verificación a un correo fuera de la lista no envía nada, y responde igual', async () => {
    const older = freshEmail()
    await registerVerified(open(), mail, older)
    mail.messages.length = 0
    const auth = beta(listed)

    for (const [path, body] of [
      ['/request-password-reset', (email: string) => ({ email, redirectTo: '/cuenta' })],
      ['/send-verification-email', (email: string) => ({ email })],
    ] as const) {
      const known = await look(await postJson(auth, path, body(older)))
      const unknown = await look(await postJson(auth, path, body(freshEmail())))
      expect(known, path).toEqual(unknown)
      expect(known.status, path).toBe(200)
    }
    expect(mail.messages).toHaveLength(0)
  })

  it('a un correo de la lista sí le llega el reinicio', async () => {
    const email = freshEmail()
    const auth = beta(email)
    await registerVerified(auth, mail, email)
    mail.messages.length = 0
    const response = await postJson(auth, '/request-password-reset', {
      email,
      redirectTo: '/cuenta',
    })
    expect(response.status).toBe(200)
    expect(mail.to(email, 'reset')).toHaveLength(1)
  })
})

describe('abierto a todos sigue como antes', () => {
  it('sin lista, cualquiera se registra y entra', async () => {
    const email = freshEmail()
    const auth = open()
    await registerVerified(auth, mail, email)
    expect((await signIn(auth, email, GOOD_PASSWORD)).status).toBe(200)
  })

  it('el enlace de verificación de un correo de la lista abre sin problema', async () => {
    const email = freshEmail()
    const auth = beta(email)
    await signUp(auth, email)
    const [verification] = mail.to(email, 'verification')
    const response = await follow(auth, verification!.url)
    expect(response.status).toBeLessThan(400)
  })
})

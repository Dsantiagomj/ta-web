import { sql } from '@payloadcms/db-postgres'
import type { Payload } from 'payload'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest'

import {
  BREACHED_PASSWORD,
  GOOD_PASSWORD,
  ORIGIN,
  authFor,
  cookieFrom,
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
  /** La forma de la respuesta sin lo que cambia cada vez: el id y las fechas. */
  async function shape(response: Response) {
    const body = (await response.json()) as { token: unknown; user: Record<string, unknown> }
    const { id, createdAt, updatedAt, email, ...rest } = body.user
    return {
      status: response.status,
      token: body.token,
      keys: Object.keys(body.user).sort(),
      types: Object.fromEntries(Object.entries(body.user).map(([k, v]) => [k, typeof v])),
      rest,
      email,
      idIsText: typeof id === 'string' && id.length > 0,
      datesAreIso: [createdAt, updatedAt].every((d) => !Number.isNaN(Date.parse(String(d)))),
    }
  }

  it('un correo fuera de la lista recibe lo mismo que un registro aceptado: sin miembro, correo ni sesión', async () => {
    const response = await signUp(beta(listed), stranger)
    const answer = await shape(response)
    expect(answer.status).toBe(200)
    expect(answer.token).toBeNull()
    expect(answer.email).toBe(stranger)
    expect(answer.rest).toMatchObject({ emailVerified: false, image: null })
    expect(await memberCount(stranger)).toBe(0)
    expect(await sessionCount(stranger)).toBe(0)
    expect(mail.to(stranger)).toHaveLength(0)
  })

  it('la respuesta tiene las mismas claves y tipos que la de un correo de la lista que ya tenía cuenta', async () => {
    const taken = freshEmail()
    const auth = beta(taken)
    await signUp(auth, taken)
    const duplicate = await shape(await signUp(auth, taken))
    const outside = await shape(await signUp(auth, freshEmail()))
    expect(outside).toEqual({ ...duplicate, email: outside.email })
  })

  it('el miembro creado antes de la lista recibe la misma respuesta que un desconocido', async () => {
    const older = freshEmail()
    await registerVerified(open(), mail, older)
    expect(await memberCount(older)).toBe(1)
    mail.messages.length = 0

    const known = await shape(await signUp(beta(listed), older))
    const unknown = await shape(await signUp(beta(listed), freshEmail()))
    expect(known).toEqual({ ...unknown, email: known.email })
    expect(known.status).toBe(200)
    expect(mail.messages).toHaveLength(0)
    expect(await memberCount(older)).toBe(1)
  })

  it('una clave corta recibe el mismo error con o sin correo en la lista', async () => {
    const inside = await look(await signUp(beta(listed), listed, 'corta'))
    const outside = await look(await signUp(beta(listed), freshEmail(), 'corta'))
    expect(inside.status).toBe(400)
    expect(outside).toEqual(inside)
    expect(JSON.parse(outside.body).code).toBe('PASSWORD_TOO_SHORT')
  })

  it('una clave filtrada se rechaza igual fuera de la lista', async () => {
    const outside = await look(await signUp(beta(listed), freshEmail(), BREACHED_PASSWORD))
    expect(outside.status).toBe(400)
    expect(JSON.parse(outside.body).code).toBe('PASSWORD_COMPROMISED')
  })

  it('fuera de la lista también pasa por Turnstile: sin desafío resuelto se rechaza como uno de la lista', async () => {
    const inside = await look(await signUp(beta(listed), listed, GOOD_PASSWORD, { captcha: null }))
    const outside = await look(
      await signUp(beta(listed), freshEmail(), GOOD_PASSWORD, { captcha: null }),
    )
    expect(inside.status).toBe(400)
    expect(outside).toEqual(inside)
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
    // Abrir el enlace de verificación deja una sesión (autoSignInAfterVerification): se
    // quita, para ver que la entrada con la lista encogida no abre otra.
    await rows(
      sql`DELETE FROM member_session USING member m WHERE user_id = m.id AND m.email = ${older}`,
    )
    expect(await sessionCount(older)).toBe(0)

    const known = await look(await signIn(beta(listed), older))
    const unknown = await look(await signIn(beta(listed), freshEmail()))
    const wrongPassword = await look(await signIn(beta(listed), older, 'otra-clave-larga-1'))
    expect(known.status).toBe(401)
    expect(known).toEqual(unknown)
    expect(known).toEqual(wrongPassword)
    expect(await sessionCount(older)).toBe(0)
  })

  it('el enlace de verificación de un miembro fuera de la lista vuelve a /entrar con BETA_CLOSED, sin sesión', async () => {
    const email = freshEmail()
    await postJson(open(), '/sign-up/email', {
      email,
      password: GOOD_PASSWORD,
      name: 'Miembro',
      acceptTerms: true,
      callbackURL: '/entrar?verificado=1',
    })
    const [verification] = mail.to(email, 'verification')
    const response = await follow(beta(listed), verification!.url)
    expect(response.status).toBe(302)
    const to = redirectOf(response)!
    expect(to.pathname).toBe('/entrar')
    expect(to.searchParams.get('error')).toBe('BETA_CLOSED')
    expect(cookieFrom(response, 'ta-session')).toBeUndefined()
    expect(await sessionCount(email)).toBe(0)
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
    // La de abrir el enlace de verificación y la de entrar.
    expect(await sessionCount(email)).toBe(2)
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

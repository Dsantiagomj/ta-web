import { randomInt } from 'node:crypto'

import { sql } from '@payloadcms/db-postgres'
import type { Payload } from 'payload'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest'

import { GET as getMe } from '@/app/(frontend)/api/me/route'
import { hintFromAuth } from '@/lib/members/session-hint'
import { MAY_HAVE_SESSION } from '@/lib/site/session-hint'

import {
  ORIGIN,
  SECRET,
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
  signUp,
} from './fixtures/member-auth-harness'
import { startPayload } from './payload'

// SA-12: el indicio de sesión contra las respuestas de verdad de Better Auth y de /api/me. Sale
// con cada entrada que abre una sesión, se va al cerrarla, y /api/me lo repone o lo quita según
// lo que diga la base, nunca según la cookie.
let payload: Payload
let auth: ReturnType<typeof authFor>
let mail: ReturnType<typeof recordEmails>
let network: ReturnType<typeof fakeNetwork>
const names = ['MEMBERS_ENABLED', 'BETTER_AUTH_SECRET', 'BETTER_AUTH_URL'] as const
const previous = Object.fromEntries(names.map((name) => [name, process.env[name]]))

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
})

afterAll(() => {
  for (const name of names) {
    if (previous[name] === undefined) delete process.env[name]
    else process.env[name] = previous[name]
  }
})

const ON = 'ta-member=1; Path=/; Max-Age=31536000; SameSite=Lax'
const OFF = 'ta-member=; Path=/; Max-Age=0; SameSite=Lax'

const freshId = () => String(randomInt(1, 2 ** 31) * 1_000_003 + randomInt(1_000_000))
const hintOf = (response: Response) => hintFromAuth(response.headers.getSetCookie())
const askMe = async (cookie?: string) => {
  const response = await getMe(
    new Request(`${ORIGIN}/api/me`, cookie ? { headers: { cookie } } : undefined),
  )
  expect(response.headers.get('cache-control')).toBe('private, no-store')
  return { body: await response.json(), hint: response.headers.getSetCookie() }
}

async function member() {
  const email = freshEmail()
  await registerVerified(auth, mail, email)
  return { email, session: cookieFrom(await signIn(auth, email), 'ta-session')! }
}

describe('las respuestas de Better Auth', () => {
  it('correo y clave, el enlace de verificación, Google y Discord lo ponen', async () => {
    const email = freshEmail()
    // Registrarse no abre sesión.
    expect(hintOf(await signUp(auth, email))).toBeNull()
    const [verification] = mail.to(email, 'verification')
    expect(hintOf(await follow(auth, verification!.url))).toBe(ON)
    expect(hintOf(await signIn(auth, email))).toBe(ON)
    expect(hintOf(await signIn(auth, email, 'otra-clave-que-no-es-12'))).toBeNull()

    for (const provider of ['google', 'discord'] as const) {
      const callback = await oauthCallback(auth, network, provider, {
        id: freshId(),
        email: freshEmail(),
        verified: true,
      })
      expect(hintOf(callback), provider).toBe(ON)
    }
  })

  it('salir lo quita, y leer una sesión que ya no existe también', async () => {
    const { session } = await member()
    expect(hintOf(await postJson(auth, '/sign-out', {}, { headers: { cookie: session } }))).toBe(
      OFF,
    )
    const read = await auth.handler(
      new Request(`${ORIGIN}/api/auth/get-session`, { headers: { cookie: session } }),
    )
    expect(await read.json()).toBeNull()
    expect(hintOf(read)).toBe(OFF)
  })
})

describe('/api/me', () => {
  it('a quien ya estaba dentro sin el indicio se lo pone, y con él lo renueva', async () => {
    const { email, session } = await member()
    // El navegador de antes del despliegue: la sesión y ta-last-method. Pregunta, y queda puesto.
    expect(MAY_HAVE_SESSION.test('ta-last-method=email')).toBe(true)
    const first = await askMe(`${session}; ta-last-method=email`)
    expect(first.body).toMatchObject({ signedIn: true, email })
    expect(first.hint).toEqual([ON])
    expect((await askMe(`${session}; ta-member=1`)).hint).toEqual([ON])
    // Un «ya se preguntó» equivocado también se corrige.
    expect((await askMe(`${session}; ta-member=0; ta-last-method=email`)).hint).toEqual([ON])
  })

  it('una sesión caducada en la base no vale aunque el indicio siga, y lo quita', async () => {
    const { email, session } = await member()
    await payload.db.drizzle.execute(sql`
      UPDATE member_session SET expires_at = now() - interval '1 minute'
      WHERE user_id = (SELECT id FROM member WHERE email = ${email})`)
    const plain = await askMe(`${session}; ta-member=1`)
    expect(plain.body).toEqual({ signedIn: false })
    expect(plain.hint).toEqual([OFF])
    // Con ta-last-method, lo mismo: preguntó por el indicio, y la página siguiente lo confirma.
    const asked = await askMe(`${session}; ta-member=1; ta-last-method=email`)
    expect(asked.body).toEqual({ signedIn: false })
    expect(asked.hint).toEqual([OFF])
    // Ya sin él, la respuesta deja que el navegador (getMe) apunte el 0 y no pregunte más.
    expect(await askMe(`${session}; ta-last-method=email`)).toEqual({
      body: { signedIn: false, ended: true },
      hint: [],
    })
    expect(MAY_HAVE_SESSION.test('ta-last-method=email; ta-member=0')).toBe(false)
  })

  it('el indicio sin sesión no dice nada de nadie, y un visitante sin cookies no recibe ninguna', async () => {
    expect(await askMe('ta-member=1; ta-premium=1')).toEqual({
      body: { signedIn: false },
      hint: [OFF],
    })
    expect(await askMe()).toEqual({ body: { signedIn: false }, hint: [] })
  })
})

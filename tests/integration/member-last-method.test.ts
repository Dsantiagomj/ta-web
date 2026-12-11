import { randomInt } from 'node:crypto'

import type { Payload } from 'payload'
import { afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest'

import {
  authFor,
  cookieFrom,
  fakeNetwork,
  follow,
  freshEmail,
  oauthCallback,
  recordEmails,
  registerVerified,
  signIn,
  signUp,
} from './fixtures/member-auth-harness'
import { startPayload } from './payload'

// «Último usado» en /entrar: la cookie ta-last-method sale con cada entrada que abre una
// sesión (correo y clave, el enlace de verificación, Google, Discord) y con ninguna otra
// respuesta. La pantalla la lee en el servidor (entrar-server.ts, lastMethodOf).
let payload: Payload
let auth: ReturnType<typeof authFor>
let mail: ReturnType<typeof recordEmails>
let network: ReturnType<typeof fakeNetwork>
const previousFlag = process.env.MEMBERS_ENABLED

beforeAll(async () => {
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
  if (previousFlag === undefined) delete process.env.MEMBERS_ENABLED
  else process.env.MEMBERS_ENABLED = previousFlag
})

const freshId = () => String(randomInt(1, 2 ** 31) * 1_000_003 + randomInt(1_000_000))
const LAST = 'ta-last-method'

/** La línea Set-Cookie entera de ta-last-method, para mirar sus atributos. */
const lastLine = (response: Response) =>
  response.headers.getSetCookie().find((line) => line.startsWith(`${LAST}=`))

describe('ta-last-method', () => {
  it('correo y clave: email, un año, legible por la página y solo de este sitio', async () => {
    const email = freshEmail()
    await registerVerified(auth, mail, email)
    const entered = await signIn(auth, email)
    expect(entered.status).toBe(200)
    expect(cookieFrom(entered, LAST)).toBe(`${LAST}=email`)
    const line = lastLine(entered)!
    expect(line).toMatch(/Max-Age=31536000/)
    expect(line).toMatch(/SameSite=Lax/i)
    expect(line).not.toMatch(/HttpOnly/i)
    expect(line).not.toMatch(/Domain=/i)
  })

  it('el enlace de verificación abre la sesión y también cuenta como correo', async () => {
    const email = freshEmail()
    const created = await signUp(auth, email)
    // Registrarse no abre sesión, así que tampoco marca nada.
    expect(cookieFrom(created, LAST)).toBeUndefined()
    const [verification] = mail.to(email, 'verification')
    const opened = await follow(auth, verification!.url)
    expect(cookieFrom(opened, LAST)).toBe(`${LAST}=email`)
  })

  it('Google y Discord dejan su nombre', async () => {
    for (const provider of ['google', 'discord'] as const) {
      const callback = await oauthCallback(auth, network, provider, {
        id: freshId(),
        email: freshEmail(),
        verified: true,
      })
      expect(cookieFrom(callback, LAST), provider).toBe(`${LAST}=${provider}`)
    }
  })

  it('una clave equivocada no cambia el último método', async () => {
    const email = freshEmail()
    await registerVerified(auth, mail, email)
    const failed = await signIn(auth, email, 'otra-clave-que-no-es-12')
    expect(failed.status).toBe(401)
    expect(cookieFrom(failed, LAST)).toBeUndefined()
  })
})

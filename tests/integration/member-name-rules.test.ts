import type { Payload } from 'payload'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest'

import {
  GOOD_PASSWORD,
  authFor,
  cookieFrom,
  fakeNetwork,
  freshEmail,
  postJson,
  recordEmails,
  registerVerified,
  signIn,
  signUp,
} from './fixtures/member-auth-harness'
import { startPayload } from './payload'

// UX-3 (C1): el límite de 40 caracteres del nombre no se queda en el formulario. El servidor
// lo comprueba en el registro y en /update-user con un código estable (`INVALID_NAME`,
// traducido en auth-strings.ts).
let payload: Payload
let mail: ReturnType<typeof recordEmails>
let network: ReturnType<typeof fakeNetwork>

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

const REJECTED: [string, string][] = [
  ['vacío', ''],
  ['solo espacios', '   '],
  ['41 caracteres (cuenta caracteres, no unidades UTF-16)', '😀'.repeat(41)],
  ['un carácter de control', 'Ana\u0007'],
  ['un salto de línea', 'Ana\nPérez'],
  ['un control de dirección (U+202E)', 'Ana‮péz'],
  ['un aislante bidi (U+2067)', '⁧Ana'],
  ['solo caracteres invisibles', '​‍⁠'],
  ['un relleno que se ve en blanco', '\u3164'],
  ['espacios e invisibles', ' ​ ­ '],
]

const ACCEPTED: [string, string][] = [
  ['un nombre normal con tilde', 'Ana María'],
  ['40 caracteres justos', '😀'.repeat(40)],
  ['con espacios alrededor, que se recortan', '  Ana  '],
  ['con un joiner entre letras (emoji compuesto)', '👩‍🚀 Astro'],
]

describe('el nombre en el registro', () => {
  it.each(REJECTED)('%s: 400 INVALID_NAME y no se crea nada', async (_name, name) => {
    const auth = authFor(payload)
    const email = freshEmail()
    const response = await postJson(auth, '/sign-up/email', {
      email,
      password: GOOD_PASSWORD,
      name,
      acceptTerms: true,
    })
    expect(response.status).toBe(400)
    expect(await response.json()).toMatchObject({ code: 'INVALID_NAME' })
    expect(mail.to(email)).toHaveLength(0)
  })

  it.each(ACCEPTED)('%s: se registra', async (_name, name) => {
    const auth = authFor(payload)
    const response = await postJson(auth, '/sign-up/email', {
      email: freshEmail(),
      password: GOOD_PASSWORD,
      name,
      acceptTerms: true,
    })
    expect(response.status).toBe(200)
  })

  it('en la beta, un correo fuera de la lista recibe el mismo 400 que uno de la lista', async () => {
    const listed = freshEmail()
    const auth = authFor(payload, { MEMBERS_ENABLED: '1', MEMBERS_BETA_EMAILS: listed })
    const body = (email: string) => ({
      email,
      password: GOOD_PASSWORD,
      name: '‮elmo',
      acceptTerms: true,
    })
    const inside = await postJson(auth, '/sign-up/email', body(listed))
    const outside = await postJson(auth, '/sign-up/email', body(freshEmail()))
    expect(inside.status).toBe(400)
    expect(outside.status).toBe(400)
    expect(await outside.json()).toEqual(await inside.json())
  })
})

describe('el nombre en /update-user', () => {
  async function session() {
    const auth = authFor(payload)
    const email = freshEmail()
    await registerVerified(auth, mail, email)
    const cookie = cookieFrom(await signIn(auth, email), 'ta-session')!
    return { auth, cookie }
  }

  it.each(REJECTED)('%s: 400 INVALID_NAME', async (_name, name) => {
    const { auth, cookie } = await session()
    const response = await postJson(auth, '/update-user', { name }, { headers: { cookie } })
    expect(response.status).toBe(400)
    expect(await response.json()).toMatchObject({ code: 'INVALID_NAME' })
  })

  it.each(ACCEPTED)('%s: se guarda', async (_name, name) => {
    const { auth, cookie } = await session()
    const response = await postJson(auth, '/update-user', { name }, { headers: { cookie } })
    expect(response.status).toBe(200)
  })

  it('un cambio sin nombre (solo la imagen) no lo toca', async () => {
    const { auth, cookie } = await session()
    const response = await postJson(
      auth,
      '/update-user',
      { image: 'https://cdn.discordapp.com/avatars/1/a.png' },
      { headers: { cookie } },
    )
    expect(response.status).toBe(200)
  })
})

describe('el registro de siempre', () => {
  it('sigue funcionando con el nombre del arnés', async () => {
    expect((await signUp(authFor(payload), freshEmail())).status).toBe(200)
  })
})

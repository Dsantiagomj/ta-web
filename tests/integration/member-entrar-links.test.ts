import type { Payload } from 'payload'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest'

import {
  GOOD_PASSWORD,
  ORIGIN,
  authFor,
  cookieFrom,
  fakeNetwork,
  follow,
  freshEmail,
  postJson,
  recordEmails,
  redirectOf,
  signIn,
  signUp,
} from './fixtures/member-auth-harness'
import { startPayload } from './payload'

// UX-3 (C1): a dónde llevan los enlaces de los correos. Las pantallas de /entrar piden la
// verificación y el reinicio con una ruta de retorno propia; Better Auth redirige allí, con la
// sesión abierta si el correo se acaba de verificar y con `?error=INVALID_TOKEN` si el enlace
// ya no sirve.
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

const CALLBACK = '/entrar?verificado=1&next=%2Fcuenta%2Fperfil'

describe('el enlace de verificación', () => {
  it('abre la sesión y vuelve a la ruta que pidió el registro', async () => {
    const auth = authFor(payload)
    const email = freshEmail()
    const created = await postJson(auth, '/sign-up/email', {
      email,
      password: GOOD_PASSWORD,
      name: 'Miembro',
      acceptTerms: true,
      callbackURL: CALLBACK,
    })
    expect(created.status).toBe(200)
    // Registrarse no abre sesión.
    expect(cookieFrom(created, 'ta-session')).toBeUndefined()

    const [verification] = mail.to(email, 'verification')
    expect(new URL(verification!.url).searchParams.get('callbackURL')).toBe(CALLBACK)
    const opened = await follow(auth, verification!.url)
    expect(opened.status).toBe(302)
    expect(redirectOf(opened)!.pathname + redirectOf(opened)!.search).toBe(CALLBACK)
    expect(cookieFrom(opened, 'ta-session')).toBeDefined()
  })

  it('un enlace que ya no sirve vuelve con ?error=INVALID_TOKEN y sin sesión', async () => {
    const auth = authFor(payload)
    const response = await follow(
      auth,
      `${ORIGIN}/api/auth/verify-email?token=roto&callbackURL=${encodeURIComponent('/entrar?verificado=1')}`,
    )
    expect(response.status).toBe(302)
    const to = redirectOf(response)!
    expect(to.pathname).toBe('/entrar')
    expect(to.searchParams.get('error')).toBe('INVALID_TOKEN')
    expect(cookieFrom(response, 'ta-session')).toBeUndefined()
  })

  it('se rechaza una ruta de retorno de otro sitio', async () => {
    const auth = authFor(payload)
    const email = freshEmail()
    const created = await postJson(auth, '/sign-up/email', {
      email,
      password: GOOD_PASSWORD,
      name: 'Miembro',
      acceptTerms: true,
      callbackURL: 'https://otro.example/entrar',
    })
    expect(created.status).toBe(403)
  })
})

describe('el enlace del reinicio', () => {
  it('lleva a /entrar/nueva-clave con el token, y con ?error=INVALID_TOKEN si ya no sirve', async () => {
    const auth = authFor(payload)
    const email = freshEmail()
    expect((await signUp(auth, email)).status).toBe(200)
    await follow(auth, mail.to(email, 'verification')[0]!.url)

    const asked = await postJson(auth, '/request-password-reset', {
      email,
      redirectTo: '/entrar/nueva-clave',
    })
    expect(asked.status).toBe(200)
    const [reset] = mail.to(email, 'reset')
    const opened = await follow(auth, reset!.url)
    expect(opened.status).toBe(302)
    const to = redirectOf(opened)!
    expect(to.pathname).toBe('/entrar/nueva-clave')
    const token = to.searchParams.get('token')
    expect(token).toBeTruthy()

    const saved = await postJson(
      auth,
      '/reset-password',
      { newPassword: 'otra-clave-larga-y-limpia-9', token },
      { captcha: null },
    )
    expect(saved.status).toBe(200)
    expect((await signIn(auth, email, 'otra-clave-larga-y-limpia-9')).status).toBe(200)

    // El mismo enlace, usado una vez, ya no abre la pantalla de la nueva clave.
    const again = await postJson(
      auth,
      '/reset-password',
      { newPassword: 'una-tercera-clave-larga-3', token },
      { captcha: null },
    )
    expect(again.status).toBe(400)
    expect(await again.json()).toMatchObject({ code: 'INVALID_TOKEN' })

    const broken = await follow(
      auth,
      `${ORIGIN}/api/auth/reset-password/falso?callbackURL=${encodeURIComponent('/entrar/nueva-clave')}`,
    )
    expect(redirectOf(broken)!.searchParams.get('error')).toBe('INVALID_TOKEN')
  })
})

describe('la beta en la entrada', () => {
  it('un correo fuera de la lista entra con el mismo 401 de una clave que no vale', async () => {
    const listed = freshEmail()
    const stranger = freshEmail()
    const auth = authFor(payload, { MEMBERS_ENABLED: '1', MEMBERS_BETA_EMAILS: listed })
    const refused = await signIn(auth, stranger)
    const wrong = await signIn(auth, listed, 'una-clave-que-no-es-la-mia-1')
    expect(refused.status).toBe(401)
    expect(await refused.json()).toMatchObject({ code: 'INVALID_EMAIL_OR_PASSWORD' })
    expect(wrong.status).toBe(401)
  })
})

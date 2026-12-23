import { expect, test } from '@playwright/test'

import {
  GOOD_PASSWORD,
  ORIGIN,
  SESSION_COOKIE,
  freshEmail,
  mailCount,
  mailFor,
  newClient,
  registerVerified,
  requestReset,
  sessionCookieOf,
  signIn,
  signUp,
} from './fixtures/cuentas-api'

// AUTH-12 (S1): registrarse con correo y clave, entrar, reiniciar la clave y salir, por los
// puntos de entrada HTTP reales (/api/auth/*, /api/me, /api/progress) de un servidor de
// producción. El correo es el transporte falso: el servidor escribe cada mensaje en una
// carpeta (MEMBER_EMAIL_OUTBOX) y la prueba lee el enlace de ahí. Turnstile usa el secreto de
// pruebas de Cloudflare, que siempre aprueba. Aún no hay página de registro (UX-3): lo de aquí
// es la API, sin navegador. El OAuth, en su frontera, está en tests/integration/member-social.test.ts
// y member-oauth-session.test.ts (las URL de Google y Discord son fijas en Better Auth).

test.describe('sin sesión', () => {
  test('/api/me dice que nadie ha entrado y /api/progress responde 401, sin caché', async ({
    playwright,
  }) => {
    const client = await newClient(playwright)
    const me = await client.get('/api/me')
    expect(me.status()).toBe(200)
    expect(await me.json()).toEqual({ signedIn: false })
    expect(me.headers()['cache-control']).toBe('private, no-store')

    const progress = await client.get('/api/progress')
    expect(progress.status()).toBe(401)
    expect(progress.headers()['cache-control']).toBe('private, no-store')
    await client.dispose()
  })
})

test.describe('registro, verificación y entrada', () => {
  test('registrarse manda el enlace; sin abrirlo no hay sesión; con él se entra y /api/me, y /api/progress lo reconocen', async ({
    playwright,
  }) => {
    const client = await newClient(playwright)
    const email = freshEmail()

    const created = await signUp(client, email)
    expect(created.status()).toBe(200)
    expect(sessionCookieOf(created)).toBeUndefined()
    await mailFor(email, 'verification')

    // Sin verificar el correo no hay sesión.
    const early = await signIn(client, email)
    expect(early.status()).toBe(403)
    expect(sessionCookieOf(early)).toBeUndefined()

    await registerVerifiedLink(client, email)

    const entered = await signIn(client, email)
    expect(entered.status()).toBe(200)
    const cookie = sessionCookieOf(entered)!
    expect(cookie).toMatch(new RegExp(`^${SESSION_COOKIE}=`))
    const setCookie = entered
      .headersArray()
      .filter((h) => h.name.toLowerCase() === 'set-cookie')
      .map((h) => h.value)
      .find((value) => value.startsWith(`${SESSION_COOKIE}=`))!
    expect(setCookie).toMatch(/HttpOnly/i)
    expect(setCookie).toMatch(/SameSite=Lax/i)
    expect(setCookie).not.toMatch(/Domain=/i)

    const me = await client.get('/api/me')
    expect(await me.json()).toMatchObject({ signedIn: true, email, premium: false, plan: 'free' })

    // El progreso, ya en el servidor: se guarda y vuelve.
    const stored = await client.post('/api/progress', {
      data: { entries: [{ kind: 'soul', key: '77', at: 1_700_000_000_000, value: true }] },
    })
    expect(stored.status()).toBe(200)
    const read = await client.get('/api/progress')
    expect(read.status()).toBe(200)
    expect((await read.json()).entries).toEqual([
      expect.objectContaining({ kind: 'soul', key: '77' }),
    ])
    await client.dispose()
  })

  test('Turnstile: sin el desafío resuelto el registro se rechaza y no sale ningún correo', async ({
    playwright,
  }) => {
    const client = await newClient(playwright)
    const email = freshEmail()
    const refused = await client.post('/api/auth/sign-up/email', {
      data: { email, password: GOOD_PASSWORD, name: 'Sin desafío', acceptTerms: true },
    })
    expect(refused.status()).toBe(400)
    // El correo, si saliera, saldría después de responder: se le da tiempo antes de contar.
    await new Promise((resolve) => setTimeout(resolve, 1_500))
    expect(mailCount(email)).toBe(0)
    await client.dispose()
  })

  test('una clave mal escrita no entra, con el mismo error para un correo que no existe', async ({
    playwright,
  }) => {
    const client = await newClient(playwright)
    const email = await registerVerified(client)
    const wrong = await signIn(client, email, 'otra-clave-que-no-es-la-9')
    const unknown = await signIn(client, freshEmail(), 'otra-clave-que-no-es-la-9')
    expect(wrong.status()).toBe(401)
    expect(unknown.status()).toBe(401)
    expect(await wrong.json()).toEqual(await unknown.json())
    expect(sessionCookieOf(wrong)).toBeUndefined()
    await client.dispose()
  })
})

test.describe('reinicio de clave', () => {
  test('el enlace fija otra clave, cierra todas las sesiones y la clave vieja deja de servir', async ({
    playwright,
  }) => {
    const client = await newClient(playwright)
    const email = await registerVerified(client)
    const first = sessionCookieOf(await signIn(client, email))!
    const other = await newClient(playwright)
    const second = sessionCookieOf(await signIn(other, email))!
    expect(first).not.toBe(second)

    // Pedirlo no revela nada: responde igual y manda el correo.
    expect((await requestReset(client, email)).status()).toBe(200)
    const { url } = await mailFor(email, 'reset')

    const landing = await client.get(url, { maxRedirects: 0 })
    expect(landing.status()).toBe(302)
    const token = new URL(landing.headers().location!, ORIGIN).searchParams.get('token')!
    expect(token).toBeTruthy()

    const newPassword = 'otra-clave-nueva-9x-reinicio'
    const done = await client.post('/api/auth/reset-password', { data: { newPassword, token } })
    expect(done.status()).toBe(200)

    // Todas las sesiones, las dos, cerradas.
    for (const cookie of [first, second]) {
      const stale = await newClient(playwright, { cookie })
      expect(await (await stale.get('/api/me')).json()).toEqual({ signedIn: false })
      await stale.dispose()
    }
    expect((await signIn(client, email)).status()).toBe(401)
    expect((await signIn(client, email, newPassword)).status()).toBe(200)

    // El enlace no sirve dos veces.
    const again = await client.post('/api/auth/reset-password', {
      data: { newPassword: 'una-tercera-clave-8z-reinicio', token },
    })
    expect(again.status()).toBe(400)
    await client.dispose()
    await other.dispose()
  })

  test('pedirlo para un correo desconocido responde igual y no manda nada', async ({
    playwright,
  }) => {
    const client = await newClient(playwright)
    const known = await registerVerified(client)
    const unknown = freshEmail()
    const a = await requestReset(client, known)
    const b = await requestReset(client, unknown)
    expect(b.status()).toBe(a.status())
    expect(await b.json()).toEqual(await a.json())
    await mailFor(known, 'reset')
    await new Promise((resolve) => setTimeout(resolve, 1_500))
    expect(mailCount(unknown)).toBe(0)
    await client.dispose()
  })
})

test.describe('salir', () => {
  test('/sign-out cierra la sesión: la cookie vieja ya no entra y no queda nada en /api/me', async ({
    playwright,
  }) => {
    const client = await newClient(playwright)
    const email = await registerVerified(client)
    const cookie = sessionCookieOf(await signIn(client, email))!
    expect(await (await client.get('/api/me')).json()).toMatchObject({ signedIn: true })

    const out = await client.post('/api/auth/sign-out', { data: {} })
    expect(out.status()).toBe(200)

    const stale = await newClient(playwright, { cookie })
    expect(await (await stale.get('/api/me')).json()).toEqual({ signedIn: false })
    expect((await stale.get('/api/progress')).status()).toBe(401)
    // Y la jarra de cookies del cliente tampoco guarda ya la sesión. Conserva ta-last-method, y
    // `ended` le dice al navegador que no pregunte en cada página (SA-12).
    expect(await (await client.get('/api/me')).json()).toEqual({ signedIn: false, ended: true })
    await stale.dispose()
    await client.dispose()
  })

  test('una petición que cambia algo desde otro origen se rechaza', async ({ playwright }) => {
    const client = await newClient(playwright)
    const email = await registerVerified(client)
    await signIn(client, email)
    const foreign = await client.post('/api/auth/sign-out', {
      data: {},
      headers: { origin: 'https://sitio-ajeno.example' },
    })
    expect(foreign.status()).toBe(403)
    expect(await (await client.get('/api/me')).json()).toMatchObject({ signedIn: true })
    await client.dispose()
  })
})

/** Abre el enlace de verificación del correo de `email` (ya enviado). */
async function registerVerifiedLink(
  client: Awaited<ReturnType<typeof newClient>>,
  email: string,
): Promise<void> {
  const { url } = await mailFor(email, 'verification')
  const verified = await client.get(url, { maxRedirects: 0 })
  expect([200, 302]).toContain(verified.status())
}

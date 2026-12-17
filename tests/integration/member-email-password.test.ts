import { sql } from '@payloadcms/db-postgres'
import type { Payload } from 'payload'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest'

import { MEMBER_SESSION_COOKIE, settleMemberBackgroundTasks } from '@/lib/members/auth'
import { setMemberEmailTransport } from '@/lib/members/email'

import {
  BREACHED_PASSWORD,
  GOOD_PASSWORD,
  ORIGIN,
  TURNSTILE_FAIL,
  authFor,
  cookieFrom,
  fakeNetwork,
  follow,
  freshEmail,
  freshIp,
  postJson,
  recordEmails,
  signIn,
  signUp,
} from './fixtures/member-auth-harness'
import { startPayload } from './payload'

// AUTH-3: correo y clave con verificación, claves filtradas, reinicio que cierra todas las
// sesiones, cambio de correo confirmado en el correo de ahora y en el nuevo, y que registrarse o pedir un
// reinicio no delate qué correos existen. Todo contra el handler de Better Auth con las
// mismas opciones que la app; el correo y la red están sustituidos (ver el arnés).
let payload: Payload
let auth: ReturnType<typeof authFor>
let mail: ReturnType<typeof recordEmails>
let network: ReturnType<typeof fakeNetwork>

beforeAll(async () => {
  payload = await startPayload()
  auth = authFor(payload)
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

async function sessionCount(email: string) {
  const result = await payload.db.drizzle.execute(sql`
    SELECT count(*)::int AS n FROM member_session s JOIN member m ON m.id = s.user_id
    WHERE m.email = ${email}`)
  return (result.rows[0] as { n: number }).n
}

/** Registra, verifica con el enlace del correo y entra; devuelve la cookie de sesión. */
async function verifiedSession(email: string, password = GOOD_PASSWORD) {
  expect((await signUp(auth, email, password)).status).toBe(200)
  const [verification] = mail.to(email, 'verification')
  expect((await follow(auth, verification!.url)).status).toBe(302)
  const response = await signIn(auth, email, password)
  expect(response.status).toBe(200)
  return cookieFrom(response, MEMBER_SESSION_COOKIE)!
}

describe('registro, verificación y entrada', () => {
  it('registrarse no abre sesión; sin verificar la entrada da 403; con el enlace del correo, 200 con cookie ta-session', async () => {
    const email = freshEmail()

    const created = await signUp(auth, email)
    expect(created.status).toBe(200)
    expect(cookieFrom(created, MEMBER_SESSION_COOKIE)).toBeUndefined()
    expect(await sessionCount(email)).toBe(0)
    expect(mail.to(email, 'verification')).toHaveLength(1)

    const blocked = await signIn(auth, email)
    expect(blocked.status).toBe(403)
    expect((await blocked.json()).code).toBe('EMAIL_NOT_VERIFIED')
    expect(cookieFrom(blocked, MEMBER_SESSION_COOKIE)).toBeUndefined()

    // Entrar sin verificar manda un enlace nuevo, y los dos sirven para verificar.
    const [, second] = mail.to(email, 'verification')
    expect(second).toBeDefined()
    expect((await follow(auth, second!.url)).status).toBe(302)

    const signedIn = await signIn(auth, email)
    expect(signedIn.status).toBe(200)
    const cookie = cookieFrom(signedIn, MEMBER_SESSION_COOKIE)
    expect(cookie).toMatch(new RegExp(`^${MEMBER_SESSION_COOKIE}=.+`))
  })

  it('una clave de menos de 10 caracteres se rechaza', async () => {
    const response = await signUp(auth, freshEmail(), 'corta-123')
    expect(response.status).toBe(400)
    expect((await response.json()).code).toBe('PASSWORD_TOO_SHORT')
  })

  it('con diez caracteres exactos se acepta', async () => {
    expect((await signUp(auth, freshEmail(), 'abcdefg-12')).status).toBe(200)
  })

  it('una clave incorrecta da el mismo error con un correo conocido que con uno desconocido', async () => {
    const known = freshEmail()
    await verifiedSession(known)
    const wrong = await signIn(auth, known, 'otra-clave-distinta-1')
    const unknown = await signIn(auth, freshEmail(), 'otra-clave-distinta-1')
    expect(wrong.status).toBe(401)
    expect(unknown.status).toBe(401)
    expect(await wrong.json()).toEqual(await unknown.json())
  })
})

describe('claves filtradas (haveibeenpwned)', () => {
  it('rechaza al registrarse una clave que aparece en filtraciones y acepta una limpia, sin salir de la red falsa', async () => {
    const rejected = await signUp(auth, freshEmail(), BREACHED_PASSWORD)
    expect(rejected.status).toBe(400)
    expect((await rejected.json()).code).toBe('PASSWORD_COMPROMISED')

    expect((await signUp(auth, freshEmail(), GOOD_PASSWORD)).status).toBe(200)

    const pwned = network.requested.filter((url) =>
      url.startsWith('https://api.pwnedpasswords.com/'),
    )
    expect(pwned).toHaveLength(2)
    // Solo viajan los cinco primeros caracteres del hash, nunca la clave.
    for (const url of pwned) expect(url).toMatch(/\/range\/[0-9A-F]{5}$/)
  })

  it('también rechaza una clave filtrada al reiniciar la clave', async () => {
    const email = freshEmail()
    await verifiedSession(email)
    await postJson(auth, '/request-password-reset', { email, redirectTo: '/restablecer' })
    const [reset] = mail.to(email, 'reset')
    const token = new URL(reset!.url).pathname.split('/').pop()!
    const response = await postJson(
      auth,
      '/reset-password',
      { newPassword: BREACHED_PASSWORD, token },
      { captcha: null },
    )
    expect(response.status).toBe(400)
    expect((await response.json()).code).toBe('PASSWORD_COMPROMISED')
  })
})

describe('reinicio de clave', () => {
  it('pedir el reinicio, usar el enlace y fijar otra clave cierra todas las sesiones', async () => {
    const email = freshEmail()
    const first = await verifiedSession(email)
    const second = cookieFrom(await signIn(auth, email), MEMBER_SESSION_COOKIE)!
    // Se abrieron tres (la del enlace de verificación, la de entrar al verificar y la segunda),
    // pero una cuenta gratis conserva solo las dos más nuevas (SESS-1, session-limit.ts).
    expect(await sessionCount(email)).toBe(2)

    const asked = await postJson(auth, '/request-password-reset', {
      email,
      redirectTo: '/restablecer',
    })
    expect(asked.status).toBe(200)
    const [reset] = mail.to(email, 'reset')
    expect(reset).toBeDefined()

    const landing = await follow(auth, reset!.url)
    expect(landing.status).toBe(302)
    const token = new URL(landing.headers.get('location')!, ORIGIN).searchParams.get('token')!

    const newPassword = 'otra-clave-nueva-9x'
    const done = await postJson(auth, '/reset-password', { newPassword, token }, { captcha: null })
    expect(done.status).toBe(200)

    expect(await sessionCount(email)).toBe(0)
    for (const cookie of [first, second]) {
      const session = await follow(auth, `${ORIGIN}/api/auth/get-session`, { cookie })
      expect(await session.json()).toBeNull()
    }
    expect((await signIn(auth, email)).status).toBe(401)
    expect((await signIn(auth, email, newPassword)).status).toBe(200)
  })

  it('el enlace de reinicio no sirve dos veces', async () => {
    const email = freshEmail()
    await verifiedSession(email)
    await postJson(auth, '/request-password-reset', { email, redirectTo: '/restablecer' })
    const token = new URL(mail.to(email, 'reset')[0]!.url).pathname.split('/').pop()!
    const body = { newPassword: 'otra-clave-nueva-9x', token }
    expect((await postJson(auth, '/reset-password', body, { captcha: null })).status).toBe(200)
    expect((await postJson(auth, '/reset-password', body, { captcha: null })).status).toBe(400)
  })
})

describe('cambio de correo', () => {
  const sessionOf = async (cookie: string) =>
    (
      await (
        await follow(auth, `${ORIGIN}/api/auth/get-session?disableCookieCache=true`, { cookie })
      ).json()
    ).user

  it('el primer enlace va al correo de ahora: el nuevo no recibe nada ni la cuenta se mueve (S2)', async () => {
    const email = freshEmail()
    const newEmail = freshEmail()
    const cookie = await verifiedSession(email)
    const before = mail.messages.length

    const asked = await postJson(
      auth,
      '/change-email',
      { newEmail },
      { captcha: null, headers: { cookie } },
    )
    expect(asked.status).toBe(200)

    const sent = mail.messages.slice(before)
    expect(sent).toHaveLength(1)
    expect(sent[0]).toMatchObject({ to: email, kind: 'change-email-confirm', newEmail })
    expect(mail.to(newEmail)).toEqual([])
    expect((await sessionOf(cookie)).email).toBe(email)
  })

  it('al abrir el enlace del buzón de ahora sale el del correo nuevo, y solo ese lo cambia (S2)', async () => {
    const email = freshEmail()
    const newEmail = freshEmail()
    const cookie = await verifiedSession(email)
    await postJson(auth, '/change-email', { newEmail }, { captcha: null, headers: { cookie } })
    const [confirm] = mail.to(email, 'change-email-confirm')

    expect((await follow(auth, confirm!.url)).status).toBe(302)
    await settleMemberBackgroundTasks()
    // El correo todavía es el de antes: falta demostrar que el nuevo buzón es de quien lo pide.
    expect((await sessionOf(cookie)).email).toBe(email)
    // Y el del buzón nuevo lleva el texto del cambio, no el del registro.
    const [verify] = mail.to(newEmail)
    expect(verify).toMatchObject({ to: newEmail, kind: 'change-email' })

    expect((await follow(auth, verify!.url)).status).toBe(302)
    expect(await sessionOf(cookie)).toMatchObject({ email: newEmail, emailVerified: true })
  })

  it('con el correo sin verificar el enlace sigue yendo directo al correo nuevo', async () => {
    const email = freshEmail()
    const newEmail = freshEmail()
    const cookie = await verifiedSession(email)
    await payload.db.drizzle.execute(
      sql`UPDATE member SET email_verified = false WHERE email = ${email}`,
    )
    const before = mail.messages.length

    const asked = await postJson(
      auth,
      '/change-email',
      { newEmail },
      { captcha: null, headers: { cookie } },
    )
    expect(asked.status).toBe(200)

    const sent = mail.messages.slice(before)
    expect(sent).toHaveLength(1)
    expect(sent[0]).toMatchObject({ to: newEmail, kind: 'change-email' })
    expect(mail.to(email).slice(before)).toEqual([])
  })

  it('pedir el correo de otro miembro no manda nada y responde igual que con uno libre', async () => {
    const email = freshEmail()
    const taken = freshEmail()
    await verifiedSession(taken)
    const cookie = await verifiedSession(email)
    const before = mail.messages.length

    const free = await postJson(
      auth,
      '/change-email',
      { newEmail: freshEmail() },
      { captcha: null, headers: { cookie } },
    )
    const sentForFree = mail.messages.length - before
    const clash = await postJson(
      auth,
      '/change-email',
      { newEmail: taken },
      { captcha: null, headers: { cookie } },
    )
    expect(clash.status).toBe(free.status)
    expect(await clash.json()).toEqual(await free.json())
    // El de uno libre mandó el aviso al buzón de ahora; el de uno ocupado, nada.
    expect(sentForFree).toBe(1)
    expect(mail.messages.length - before).toBe(1)
  })
})

describe('enumeración de cuentas', () => {
  it('registrarse con un correo que ya existe responde igual que con uno nuevo', async () => {
    const taken = freshEmail()
    await verifiedSession(taken)

    const fresh = await signUp(auth, freshEmail())
    const repeated = await signUp(auth, taken)

    expect(repeated.status).toBe(fresh.status)
    const a = await fresh.json()
    const b = await repeated.json()
    expect(Object.keys(b).sort()).toEqual(Object.keys(a).sort())
    expect(b.token).toBeNull()
    expect(Object.keys(b.user).sort()).toEqual(Object.keys(a.user).sort())
    expect(cookieFrom(repeated, MEMBER_SESSION_COOKIE)).toBeUndefined()
    // El dueño de la cuenta no recibe un segundo enlace de verificación por esto.
    expect(mail.to(taken, 'verification')).toHaveLength(1)
  })

  it('la respuesta no espera al correo: un envío lento no delata que la cuenta existe', async () => {
    const known = freshEmail()
    await verifiedSession(known)
    // Un transporte que no termina hasta que la prueba lo suelta.
    let release = () => {}
    const gate = new Promise<void>((resolve) => (release = resolve))
    setMemberEmailTransport(() => gate)
    const send = (path: string, body: unknown) =>
      auth.handler(
        new Request(`${ORIGIN}/api/auth${path}`, {
          method: 'POST',
          headers: {
            origin: ORIGIN,
            'content-type': 'application/json',
            'cf-connecting-ip': freshIp(),
            'x-captcha-response': 'token',
          },
          body: JSON.stringify(body),
        }),
      )
    const answered = (response: Promise<Response>) =>
      Promise.race([
        response.then((r) => r.status),
        new Promise((resolve) => setTimeout(() => resolve('esperando el correo'), 2000)),
      ])

    try {
      expect(
        await answered(send('/request-password-reset', { email: known, redirectTo: '/r' })),
      ).toBe(200)
      expect(
        await answered(
          send('/sign-up/email', {
            email: freshEmail(),
            password: GOOD_PASSWORD,
            name: 'M',
            acceptTerms: true,
          }),
        ),
      ).toBe(200)
    } finally {
      release()
      await settleMemberBackgroundTasks()
    }
  })

  it('pedir un reinicio para un correo desconocido responde igual que para uno conocido, sin enviar nada', async () => {
    const known = freshEmail()
    await verifiedSession(known)
    const unknown = freshEmail()

    const a = await postJson(auth, '/request-password-reset', {
      email: known,
      redirectTo: '/restablecer',
    })
    const b = await postJson(auth, '/request-password-reset', {
      email: unknown,
      redirectTo: '/restablecer',
    })

    expect(b.status).toBe(a.status)
    expect(await b.json()).toEqual(await a.json())
    expect(mail.to(known, 'reset')).toHaveLength(1)
    expect(mail.to(unknown)).toEqual([])
  })
})

describe('Turnstile en el registro y en el reinicio', () => {
  const siteverify = () =>
    network.requested.filter(
      (url) => url === 'https://challenges.cloudflare.com/turnstile/v0/siteverify',
    )

  it('sin respuesta del desafío, registrarse y pedir un reinicio dan 400 y no crean ni envían nada', async () => {
    const email = freshEmail()
    const signedUp = await signUp(auth, email, GOOD_PASSWORD, { captcha: null })
    expect(signedUp.status).toBe(400)
    expect(mail.to(email)).toEqual([])
    const rows = await payload.db.drizzle.execute(sql`SELECT 1 FROM member WHERE email = ${email}`)
    expect(rows.rows).toHaveLength(0)

    const known = freshEmail()
    await verifiedSession(known)
    const asked = await postJson(
      auth,
      '/request-password-reset',
      { email: known },
      { captcha: null },
    )
    expect(asked.status).toBe(400)
    expect(mail.to(known, 'reset')).toEqual([])
  })

  it('con una respuesta que Cloudflare rechaza, 403 y nada se crea ni se envía', async () => {
    const email = freshEmail()
    const signedUp = await signUp(auth, email, GOOD_PASSWORD, { captcha: 'rechazado' })
    expect(signedUp.status).toBe(403)
    expect(mail.to(email)).toEqual([])

    const known = freshEmail()
    await verifiedSession(known)
    const asked = await postJson(
      auth,
      '/request-password-reset',
      { email: known },
      { captcha: 'rechazado' },
    )
    expect(asked.status).toBe(403)
    expect(mail.to(known, 'reset')).toEqual([])
  })

  it('con el secreto de prueba que siempre rechaza, ni una respuesta buena entra', async () => {
    const strict = authFor(payload, { TURNSTILE_SECRET_KEY: TURNSTILE_FAIL })
    const response = await signUp(strict, freshEmail())
    expect(response.status).toBe(403)
  })

  it('se verifica en el servidor, una vez por petición con desafío, y entrar no lo pide', async () => {
    const before = siteverify().length
    const email = freshEmail()
    await signUp(auth, email)
    expect(siteverify()).toHaveLength(before + 1)
    await signIn(auth, email)
    expect(siteverify()).toHaveLength(before + 1)
  })
})

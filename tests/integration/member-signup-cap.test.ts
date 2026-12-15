import { sql } from '@payloadcms/db-postgres'
import type { Payload } from 'payload'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest'

import { MEMBER_SESSION_COOKIE } from '@/lib/members/auth'
import { emailSignUpOpen, emailSignUpsToday } from '@/lib/members/sign-up-cap'

import {
  authFor,
  cookieFrom,
  fakeNetwork,
  freshEmail,
  freshIp,
  oauthCallback,
  recordEmails,
  redirectOf,
  signUp,
} from './fixtures/member-auth-harness'
import { startPayload } from './payload'

// El tope diario de registros con correo y contraseña: cada uno gasta correos de Resend, y la
// cuota diaria se reparte entre registros y cambios de clave o de correo. Llegado el tope, el
// servidor rechaza `/sign-up/email` con `SIGN_UP_CLOSED` antes de crear nada; Google y Discord
// no gastan correo y siguen abiertos. Las pruebas comparten base, así que el tope se fija
// sobre la cuenta de hoy (`MEMBERS_EMAIL_SIGNUPS_PER_DAY`).
let payload: Payload
let mail: ReturnType<typeof recordEmails>
let network: ReturnType<typeof fakeNetwork>

const PROVIDERS = { GOOGLE_CLIENT_ID: 'google-id', GOOGLE_CLIENT_SECRET: 'google-secret' }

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

async function memberCount(email: string): Promise<number> {
  const result = await payload.db.drizzle.execute(
    sql`SELECT count(*)::int AS n FROM member WHERE email = ${email}`,
  )
  return (result.rows[0] as { n: number }).n
}

const capAt = (limit: number) =>
  authFor(payload, { MEMBERS_EMAIL_SIGNUPS_PER_DAY: String(limit), ...PROVIDERS })

describe('tope diario de registros con correo y contraseña', () => {
  it('por debajo del tope registra, y el registro que lo alcanza cierra el siguiente', async () => {
    const today = await emailSignUpsToday(payload.db.drizzle)
    const auth = capAt(today + 1)
    const first = freshEmail()
    expect((await signUp(auth, first)).status).toBe(200)
    expect(mail.to(first, 'verification')).toHaveLength(1)
    expect(await emailSignUpsToday(payload.db.drizzle)).toBe(today + 1)

    const second = freshEmail()
    const closed = await signUp(auth, second)
    expect(closed.status).toBe(403)
    expect(await closed.json()).toMatchObject({ code: 'SIGN_UP_CLOSED' })
    expect(await memberCount(second)).toBe(0)
    expect(mail.to(second)).toHaveLength(0)
  })

  it('con el tope en 0 el registro está cerrado desde el primero', async () => {
    const email = freshEmail()
    const response = await signUp(capAt(0), email)
    expect(response.status).toBe(403)
    expect(await response.json()).toMatchObject({ code: 'SIGN_UP_CLOSED' })
    expect(await memberCount(email)).toBe(0)
  })

  it('emailSignUpOpen dice lo mismo que el servidor', async () => {
    const today = await emailSignUpsToday(payload.db.drizzle)
    const db = payload.db.drizzle
    expect(await emailSignUpOpen(db, { MEMBERS_EMAIL_SIGNUPS_PER_DAY: String(today + 1) })).toBe(
      true,
    )
    expect(await emailSignUpOpen(db, { MEMBERS_EMAIL_SIGNUPS_PER_DAY: String(today) })).toBe(false)
  })

  it('el cierre no delata a la beta: un correo de la lista y uno de fuera reciben lo mismo', async () => {
    const listed = freshEmail()
    const stranger = freshEmail()
    const auth = authFor(payload, {
      MEMBERS_ENABLED: '1',
      MEMBERS_BETA_EMAILS: listed,
      MEMBERS_EMAIL_SIGNUPS_PER_DAY: '0',
    })
    const [inList, outOfList] = await Promise.all([signUp(auth, listed), signUp(auth, stranger)])
    expect(inList.status).toBe(403)
    expect(outOfList.status).toBe(403)
    expect(await outOfList.json()).toEqual(await inList.json())
  })

  it('Google sigue creando cuentas con el registro por correo cerrado', async () => {
    const email = freshEmail()
    const response = await oauthCallback(capAt(0), network, 'google', {
      id: `g-${email}`,
      email,
      verified: true,
    })
    expect(redirectOf(response)?.pathname).toBe('/cuenta')
    expect(cookieFrom(response, MEMBER_SESSION_COOKIE)).toBeDefined()
    expect(await memberCount(email)).toBe(1)
  })
})

// S4: el tope por IP, aparte del global. Una IP que rota dentro del límite de Better Auth (3 por
// 10 minutos) no puede vaciar el tope de 50 del día. Cuenta los registros que crean cuenta.
describe('tope diario de registros con correo por IP (S4)', () => {
  const perIp = (limit: number) =>
    authFor(payload, { MEMBERS_EMAIL_SIGNUPS_PER_IP_PER_DAY: String(limit), ...PROVIDERS })

  it('una IP con el tope lleno recibe SIGN_UP_CLOSED sin crear nada, y otra IP sigue entrando', async () => {
    const auth = perIp(2)
    const ip = freshIp()
    for (let i = 0; i < 2; i++) {
      expect((await signUp(auth, freshEmail(), undefined, { ip })).status).toBe(200)
    }

    const email = freshEmail()
    const closed = await signUp(auth, email, undefined, { ip })
    expect(closed.status).toBe(403)
    expect(await closed.json()).toMatchObject({ code: 'SIGN_UP_CLOSED' })
    expect(await memberCount(email)).toBe(0)
    expect(mail.to(email)).toHaveLength(0)

    const other = freshEmail()
    expect((await signUp(auth, other, undefined, { ip: freshIp() })).status).toBe(200)
    expect(await memberCount(other)).toBe(1)
  })

  it('lo que no crea una cuenta no gasta el tope de la IP', async () => {
    const auth = perIp(1)
    const ip = freshIp()
    // Sin los términos el servidor rechaza antes de crear nada.
    expect((await signUp(auth, freshEmail(), undefined, { ip, acceptTerms: false })).status).toBe(
      400,
    )
    expect((await signUp(auth, freshEmail(), undefined, { ip })).status).toBe(200)
    expect((await signUp(auth, freshEmail(), undefined, { ip })).status).toBe(403)
  })

  it('Google no cuenta contra ninguna IP', async () => {
    const counters = async () => {
      const result = await payload.db.drizzle.execute(
        sql`SELECT coalesce(sum(count), 0)::int AS n FROM member_rate_limit WHERE key LIKE 'signup-ip:%'`,
      )
      return (result.rows[0] as { n: number }).n
    }
    const before = await counters()
    const email = freshEmail()
    const response = await oauthCallback(perIp(1), network, 'google', {
      id: `g-${email}`,
      email,
      verified: true,
    })
    expect(redirectOf(response)?.pathname).toBe('/cuenta')
    expect(await counters()).toBe(before)
  })

  it('el tope global sigue mandando aunque la IP tenga cupo', async () => {
    const today = await emailSignUpsToday(payload.db.drizzle)
    const auth = authFor(payload, {
      MEMBERS_EMAIL_SIGNUPS_PER_DAY: String(today),
      MEMBERS_EMAIL_SIGNUPS_PER_IP_PER_DAY: '5',
    })
    const closed = await signUp(auth, freshEmail())
    expect(closed.status).toBe(403)
    expect(await closed.json()).toMatchObject({ code: 'SIGN_UP_CLOSED' })
  })
})

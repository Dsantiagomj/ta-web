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

import { sql } from '@payloadcms/db-postgres'
import type { Payload } from 'payload'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest'

import {
  authFor,
  fakeNetwork,
  freshEmail,
  freshIp,
  postJson,
  recordEmails,
  signIn,
  signUp,
} from './fixtures/member-auth-harness'
import { startPayload } from './payload'

// AUTH-3: los límites de uso (docs/legacy/security.md, «Credential stuffing» y «Sign-up
// spam»): entrar 5 por minuto y por IP, registrarse 3 cada 10 minutos por IP, pedir un
// reinicio 3 por hora y por correo. Los contadores están en `member_rate_limit`. Cada
// prueba usa sus propias IP y correos, así que los contadores de una no tocan a otra.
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

async function limitRows(like: string) {
  const result = await payload.db.drizzle.execute(
    sql`SELECT key, count FROM member_rate_limit WHERE key LIKE ${like} ORDER BY key`,
  )
  return result.rows as { key: string; count: number }[]
}

describe('entrar: 5 por minuto y por IP', () => {
  it('el sexto intento desde la misma IP da 429 con X-Retry-After, aunque la clave sea otra; otra IP sigue entrando', async () => {
    const ip = freshIp()
    const email = freshEmail()
    for (let attempt = 1; attempt <= 5; attempt++) {
      const response = await signIn(auth, email, `clave-equivocada-${attempt}`, { ip })
      expect(response.status).toBe(401)
    }
    const blocked = await signIn(auth, email, 'clave-equivocada-6', { ip })
    expect(blocked.status).toBe(429)
    expect(Number(blocked.headers.get('x-retry-after'))).toBeGreaterThan(0)
    expect(Number(blocked.headers.get('x-retry-after'))).toBeLessThanOrEqual(60)

    const other = await signIn(auth, email, 'clave-equivocada-1', { ip: freshIp() })
    expect(other.status).toBe(401)
  })

  it('el contador vive en member_rate_limit, con la IP y la ruta por clave', async () => {
    const ip = freshIp()
    await signIn(auth, freshEmail(), 'clave-equivocada-1', { ip })
    await signIn(auth, freshEmail(), 'clave-equivocada-2', { ip })
    expect(await limitRows(`${ip}|%`)).toEqual([{ key: `${ip}|/sign-in/email`, count: 2 }])
  })
})

describe('registrarse: 3 cada 10 minutos por IP', () => {
  it('el cuarto registro desde la misma IP da 429 y no crea la cuenta; otra IP sigue pudiendo', async () => {
    const ip = freshIp()
    for (let n = 1; n <= 3; n++)
      expect((await signUp(auth, freshEmail(), undefined, { ip })).status).toBe(200)

    const email = freshEmail()
    const blocked = await signUp(auth, email, undefined, { ip })
    expect(blocked.status).toBe(429)
    expect(mail.to(email)).toEqual([])

    expect((await signUp(auth, freshEmail(), undefined, { ip: freshIp() })).status).toBe(200)
  })
})

describe('pedir un reinicio: 3 por hora y por correo', () => {
  const ask = (email: string, ip = freshIp(), captcha: string | null = 'token') =>
    postJson(
      auth,
      '/request-password-reset',
      { email, redirectTo: '/restablecer' },
      { ip, captcha },
    )

  it('la cuarta petición para el mismo correo da 429 aunque venga de otra IP; otros correos no se tocan', async () => {
    const email = freshEmail()
    for (let n = 1; n <= 3; n++) expect((await ask(email)).status).toBe(200)

    const blocked = await ask(email)
    expect(blocked.status).toBe(429)
    expect(Number(blocked.headers.get('x-retry-after'))).toBeGreaterThan(0)
    expect(Number(blocked.headers.get('x-retry-after'))).toBeLessThanOrEqual(3600)

    expect((await ask(freshEmail())).status).toBe(200)
  })

  it('cuenta igual si el correo existe o no, y sin distinguir mayúsculas', async () => {
    const unknown = freshEmail()
    expect((await ask(unknown)).status).toBe(200)
    expect((await ask(unknown.toUpperCase())).status).toBe(200)
    expect((await ask(unknown)).status).toBe(200)
    expect((await ask(unknown)).status).toBe(429)
  })

  it('guarda un hash del correo, nunca el correo', async () => {
    const email = freshEmail()
    await ask(email)
    expect(await limitRows(`%${email}%`)).toEqual([])
    const rows = await limitRows('reset-email:%')
    expect(rows.length).toBeGreaterThan(0)
    for (const row of rows) expect(row.key).toMatch(/^reset-email:[0-9a-f]{64}$/)
  })

  it('una petición sin desafío resuelto no gasta los intentos de ese correo', async () => {
    const email = freshEmail()
    for (let n = 1; n <= 5; n++) expect((await ask(email, freshIp(), null)).status).toBe(400)
    for (let n = 1; n <= 3; n++) expect((await ask(email)).status).toBe(200)
  })

  it('también hay un límite por IP, más ancho, contra quien prueba muchos correos', async () => {
    const ip = freshIp()
    for (let n = 1; n <= 10; n++) expect((await ask(freshEmail(), ip)).status).toBe(200)
    expect((await ask(freshEmail(), ip)).status).toBe(429)
  })
})

describe('reenviar la verificación: Turnstile, 3 por hora y por correo', () => {
  const ask = (email: string, ip = freshIp(), captcha: string | null = 'token') =>
    postJson(auth, '/send-verification-email', { email, callbackURL: '/' }, { ip, captcha })

  it('sin desafío resuelto da 400 y no envía nada', async () => {
    const email = freshEmail()
    expect((await signUp(auth, email)).status).toBe(200)
    const sent = mail.to(email, 'verification').length

    expect((await ask(email, freshIp(), null)).status).toBe(400)
    expect(mail.to(email, 'verification')).toHaveLength(sent)
  })

  it('el cuarto reenvío al mismo correo da 429 aunque cada uno venga de otra IP', async () => {
    const email = freshEmail()
    expect((await signUp(auth, email)).status).toBe(200)
    for (let n = 1; n <= 3; n++) expect((await ask(email)).status).toBe(200)

    expect((await ask(email)).status).toBe(429)
    // El del registro más los tres reenvíos: el buzón de la víctima no se llena.
    expect(mail.to(email, 'verification')).toHaveLength(4)
    for (const row of await limitRows('verify-email:%')) {
      expect(row.key).toMatch(/^verify-email:[0-9a-f]{64}$/)
    }
  })

  it('también hay un límite por IP, más ancho', async () => {
    const ip = freshIp()
    for (let n = 1; n <= 10; n++) expect((await ask(freshEmail(), ip)).status).toBe(200)
    expect((await ask(freshEmail(), ip)).status).toBe(429)
  })
})

describe('una IP que no viene de cf-connecting-ip no cuenta', () => {
  // Sin la cabecera de Cloudflare, Better Auth usa 127.0.0.1 en pruebas y desarrollo, y en
  // producción un contador común (`no-trusted-ip`): en los dos casos un solo contador por ruta.
  const clean = () =>
    payload.db.drizzle.execute(
      sql`DELETE FROM member_rate_limit WHERE key = '127.0.0.1|/sign-in/email'`,
    )
  beforeEach(clean)
  afterEach(clean)

  it('x-forwarded-for, que el cliente escribe, no da a cada petición su propio contador', async () => {
    const email = freshEmail()
    const statuses: number[] = []
    for (let n = 1; n <= 6; n++) {
      const response = await signIn(auth, email, `clave-equivocada-${n}`, {
        ip: null,
        headers: { 'x-forwarded-for': `198.51.100.${n}` },
      })
      statuses.push(response.status)
    }
    expect(statuses).toEqual([401, 401, 401, 401, 401, 429])
    expect(await limitRows('198.51.100.%')).toEqual([])
  })
})

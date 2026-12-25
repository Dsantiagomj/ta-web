import { createHash, createHmac, randomBytes } from 'node:crypto'

import { sql } from '@payloadcms/db-postgres'
import type { Payload } from 'payload'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'

import { DEVICE_COOKIE } from '@/lib/members/devices'
import { MEMBER_SESSION_COOKIE } from '@/lib/members/auth'

import { holdingMemberInserts, pausingAfterFirstRead, untilSomeoneWaits } from './fixtures/locks'
import {
  BREACHED_PASSWORD,
  SECRET,
  authFor,
  cookieFrom,
  fakeNetwork,
  freshEmail,
  freshIp,
  oauthCallback,
  postJson,
  recordEmails,
  redirectOf,
  registerVerified,
  signIn,
  signUp,
} from './fixtures/member-auth-harness'
import { startPayload } from './payload'

// Los dispositivos de cada miembro: la cookie `ta-device` (un id al azar, HttpOnly) marca el
// navegador, y cada registro y cada sesión dejan en `member_device` un HMAC de ese id y de la
// IP. Un navegador que ya registró tres cuentas en 30 días no registra una cuarta, ni con
// correo ni con Google o Discord. Entrar en una cuenta que ya existe nunca se corta.
let payload: Payload
let mail: ReturnType<typeof recordEmails>
let network: ReturnType<typeof fakeNetwork>
let auth: ReturnType<typeof authFor>

const PROVIDERS = {
  GOOGLE_CLIENT_ID: 'google-id',
  GOOGLE_CLIENT_SECRET: 'google-secret',
  DISCORD_CLIENT_ID: 'discord-id',
  DISCORD_CLIENT_SECRET: 'discord-secret',
}

beforeAll(async () => {
  payload = await startPayload()
  auth = authFor(payload, PROVIDERS)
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

type DeviceRow = { device_hash: string; ip_hash: string | null; signed_up: boolean }

async function devicesOf(email: string): Promise<DeviceRow[]> {
  const result = await payload.db.drizzle.execute(sql`
    SELECT d.device_hash, d.ip_hash, d.signed_up FROM member_device d
    JOIN member m ON m.id = d.member_id WHERE m.email = ${email}
    ORDER BY d.created_at`)
  return result.rows as DeviceRow[]
}

async function memberCount(email: string): Promise<number> {
  const result = await payload.db.drizzle.execute(
    sql`SELECT count(*)::int AS n FROM member WHERE email = ${email}`,
  )
  return (result.rows[0] as { n: number }).n
}

/** Las filas del navegador: las de `member_device` y las de los registros sin cuenta. */
async function rowsOf(id: string) {
  const result = await payload.db.drizzle.execute(sql`
    SELECT (SELECT count(*)::int FROM member_device WHERE device_hash = ${hashOf(id)}) AS devices,
      (SELECT count(*)::int FROM member_rate_limit
        WHERE starts_with(key, ${`signup-device:${hashOf(id)}:`})) AS notes`)
  return result.rows[0]
}

const hashOf = (value: string) =>
  createHmac('sha256', SECRET).update(`device:${value}`).digest('base64url')
const freshDevice = () => randomBytes(32).toString('base64url')
const withDevice = (id: string) => ({ headers: { cookie: `${DEVICE_COOKIE}=${id}` } })

/** Tres registros desde el mismo navegador: el límite por defecto. */
async function fillDevice(id: string, times = 3) {
  for (let i = 0; i < times; i++) {
    expect((await signUp(auth, freshEmail(), undefined, withDevice(id))).status).toBe(200)
  }
}

/** Tres registros con correo que responden bien sin crear cuenta: también es el límite. */
async function fillDeviceWithoutAccounts(id: string, times = 3) {
  for (let i = 0; i < times; i++) {
    const existing = freshEmail()
    expect((await signUp(auth, existing)).status).toBe(200)
    expect((await signUp(auth, existing, undefined, withDevice(id))).status).toBe(200)
  }
}

/** Dos cuentas creadas y un registro sin cuenta: los dos recuentos suman. */
async function fillDeviceWithBoth(id: string) {
  await fillDevice(id, 2)
  await fillDeviceWithoutAccounts(id, 1)
}

/** Un usuario de Google o Discord con el correo verificado; su id es un número, como en Discord. */
const verifiedUser = (email: string) => ({
  id: BigInt(`0x${createHash('sha256').update(email).digest('hex').slice(0, 15)}`).toString(),
  email,
  verified: true,
})

/** Las cabeceras de la cookie del dispositivo, sin su valor, que cambia en cada respuesta. */
const deviceCookieShape = (response: Response) =>
  response.headers
    .getSetCookie()
    .filter((cookie) => cookie.startsWith(`${DEVICE_COOKIE}=`))
    .map((cookie) => cookie.replace(/^[^;]*/, `${DEVICE_COOKIE}=…`))

describe('la cookie no delata si un correo ya tiene cuenta', () => {
  it('un correo nuevo, uno que ya existe y uno fuera de la beta reciben la misma cookie', async () => {
    const existing = freshEmail()
    expect((await signUp(auth, existing)).status).toBe(200)
    const listed = freshEmail()
    const inBeta = authFor(payload, {
      MEMBERS_ENABLED: '1',
      MEMBERS_BETA_EMAILS: listed,
      ...PROVIDERS,
    })

    const fresh = await signUp(auth, freshEmail())
    const again = await signUp(auth, existing)
    const outsideBeta = await signUp(inBeta, freshEmail())
    for (const response of [fresh, again, outsideBeta]) expect(response.status).toBe(200)

    expect(deviceCookieShape(fresh)).toHaveLength(1)
    expect(deviceCookieShape(again)).toEqual(deviceCookieShape(fresh))
    expect(deviceCookieShape(outsideBeta)).toEqual(deviceCookieShape(fresh))
  })
})

describe('la cookie del dispositivo', () => {
  it('un registro sin cookie recibe una nueva, HttpOnly, y su fila apunta a ella', async () => {
    const email = freshEmail()
    const response = await signUp(auth, email)
    expect(response.status).toBe(200)
    const line = response.headers
      .getSetCookie()
      .find((cookie) => cookie.startsWith(`${DEVICE_COOKIE}=`))
    expect(line).toMatch(/HttpOnly/i)
    expect(line).toMatch(/SameSite=Lax/i)
    expect(line).toMatch(/Max-Age=34560000/)
    const id = cookieFrom(response, DEVICE_COOKIE)!.split('=')[1]!
    expect(id).toMatch(/^[A-Za-z0-9_-]{43}$/)
    expect(await devicesOf(email)).toEqual([
      { device_hash: hashOf(id), ip_hash: expect.any(String), signed_up: true },
    ])
  })

  it('empezar un OAuth sin cookie la recibe, para que el callback la traiga', async () => {
    const start = await postJson(
      auth,
      '/sign-in/social',
      { provider: 'google', callbackURL: '/cuenta' },
      { captcha: null },
    )
    expect(start.status).toBe(200)
    expect(cookieFrom(start, DEVICE_COOKIE)?.split('=')[1]).toMatch(/^[A-Za-z0-9_-]{43}$/)
  })

  it('con una cookie válida la conserva y la usa', async () => {
    const id = freshDevice()
    const email = freshEmail()
    const response = await signUp(auth, email, undefined, withDevice(id))
    expect(response.status).toBe(200)
    expect(cookieFrom(response, DEVICE_COOKIE)).toBeUndefined()
    expect((await devicesOf(email)).map((row) => row.device_hash)).toEqual([hashOf(id)])
  })

  it('una cookie que no es un id se trata como ausente y se cambia', async () => {
    const email = freshEmail()
    const response = await signUp(auth, email, undefined, withDevice('no-vale'))
    const id = cookieFrom(response, DEVICE_COOKIE)?.split('=')[1]
    expect(id).toMatch(/^[A-Za-z0-9_-]{43}$/)
    expect((await devicesOf(email)).map((row) => row.device_hash)).toEqual([hashOf(id!)])
  })

  it('la IP se guarda como HMAC, nunca en claro', async () => {
    const email = freshEmail()
    const ip = freshIp()
    expect((await signUp(auth, email, undefined, { ip })).status).toBe(200)
    const [row] = await devicesOf(email)
    expect(row?.ip_hash).toBe(createHmac('sha256', SECRET).update(`ip:${ip}`).digest('base64url'))
  })

  it('cada inicio de sesión desde otro navegador suma una fila sin marcarla como registro', async () => {
    const email = freshEmail()
    await registerVerified(auth, mail, email)
    const other = freshDevice()
    expect((await signIn(auth, email, undefined, withDevice(other))).status).toBe(200)
    expect((await signIn(auth, email, undefined, withDevice(other))).status).toBe(200)
    const rows = await devicesOf(email)
    expect(rows.filter((row) => row.device_hash === hashOf(other))).toEqual([
      { device_hash: hashOf(other), ip_hash: expect.any(String), signed_up: false },
    ])
    expect(rows.filter((row) => row.signed_up)).toHaveLength(1)
  })

  it('borrar al miembro borra sus dispositivos', async () => {
    const email = freshEmail()
    await signUp(auth, email)
    await payload.db.drizzle.execute(sql`DELETE FROM member WHERE email = ${email}`)
    const left = await payload.db.drizzle.execute(sql`
      SELECT count(*)::int AS n FROM member_device d
      WHERE NOT EXISTS (SELECT 1 FROM member m WHERE m.id = d.member_id)`)
    expect((left.rows[0] as { n: number }).n).toBe(0)
  })
})

describe('el límite de cuentas por dispositivo', () => {
  it('tres registros pasan; el cuarto desde el mismo navegador es 403 y no crea nada', async () => {
    const id = freshDevice()
    for (let i = 0; i < 3; i++) {
      expect((await signUp(auth, freshEmail(), undefined, withDevice(id))).status).toBe(200)
    }
    const fourth = freshEmail()
    const response = await signUp(auth, fourth, undefined, withDevice(id))
    expect(response.status).toBe(403)
    expect(await response.json()).toMatchObject({ code: 'DEVICE_SIGN_UP_LIMIT' })
    expect(await memberCount(fourth)).toBe(0)
    expect(mail.to(fourth)).toHaveLength(0)
    // Otro navegador sí registra.
    expect((await signUp(auth, fourth, undefined, withDevice(freshDevice()))).status).toBe(200)
  })

  it('los registros de hace más de 30 días ya no cuentan', async () => {
    const id = freshDevice()
    await fillDevice(id)
    await payload.db.drizzle.execute(sql`
      UPDATE member_device SET created_at = now() - interval '31 days'
      WHERE device_hash = ${hashOf(id)}`)
    expect((await signUp(auth, freshEmail(), undefined, withDevice(id))).status).toBe(200)
  })

  it('entrar en una cuenta existente desde un navegador lleno sigue funcionando', async () => {
    const email = freshEmail()
    await registerVerified(auth, mail, email)
    const id = freshDevice()
    await fillDevice(id)
    expect((await signIn(auth, email, undefined, withDevice(id))).status).toBe(200)
  })

  it('en la beta, el límite responde igual a un correo de la lista y a uno de fuera', async () => {
    const listed = freshEmail()
    const beta = authFor(payload, { MEMBERS_ENABLED: '1', MEMBERS_BETA_EMAILS: listed })
    const id = freshDevice()
    await fillDevice(id)
    const [inList, outOfList] = await Promise.all([
      signUp(beta, listed, undefined, withDevice(id)),
      signUp(beta, freshEmail(), undefined, withDevice(id)),
    ])
    expect(inList.status).toBe(403)
    expect(outOfList.status).toBe(403)
    expect(await outOfList.json()).toEqual(await inList.json())
  })

  it('cuenta un registro por correo, cree o no la cuenta, y repetirlo no suma', async () => {
    const existing = freshEmail()
    expect((await signUp(auth, existing)).status).toBe(200)
    const inBeta = authFor(payload, { MEMBERS_ENABLED: '1', MEMBERS_BETA_EMAILS: freshEmail() })
    const cases = [
      [auth, freshEmail()],
      [auth, existing],
      [inBeta, freshEmail()],
    ] as const

    for (const [server, email] of cases) {
      const device = withDevice(freshDevice())
      const statuses = []
      for (let i = 0; i < 2; i++) {
        statuses.push((await signUp(server, email, undefined, device)).status)
      }
      for (let i = 0; i < 3; i++) {
        statuses.push((await signUp(auth, freshEmail(), undefined, device)).status)
      }
      expect(statuses).toEqual([200, 200, 200, 200, 403])
    }
  })

  it('repetir un correo registrado aquí hace más de 30 días vuelve a contar uno', async () => {
    const id = freshDevice()
    const device = withDevice(id)
    const old = freshEmail()
    expect((await signUp(auth, old, undefined, device)).status).toBe(200)
    await payload.db.drizzle.execute(sql`
      UPDATE member_device SET created_at = now() - interval '31 days'
      WHERE device_hash = ${hashOf(id)}`)

    const statuses = []
    for (const email of [old, freshEmail(), freshEmail(), freshEmail()]) {
      statuses.push((await signUp(auth, email, undefined, device)).status)
    }
    expect(statuses).toEqual([200, 200, 200, 403])
  })

  it('un registro sin cuenta deja de contar a los 30 días', async () => {
    const id = freshDevice()
    const device = withDevice(id)
    const existing = freshEmail()
    expect((await signUp(auth, existing)).status).toBe(200)
    await signUp(auth, existing, undefined, device)
    await payload.db.drizzle.execute(sql`
      UPDATE member_rate_limit SET last_request = last_request - ${30 * 24 * 60 * 60 * 1000}::bigint
      WHERE starts_with(key, ${`signup-device:${hashOf(id)}:`})`)

    const statuses = []
    for (let i = 0; i < 4; i++) {
      statuses.push((await signUp(auth, freshEmail(), undefined, device)).status)
    }
    expect(statuses).toEqual([200, 200, 200, 403])
  })

  it('un correo que después crea su cuenta con Google sigue contando uno', async () => {
    const id = freshDevice()
    const device = withDevice(id)
    const email = freshEmail()
    const inBeta = authFor(payload, { MEMBERS_ENABLED: '1', MEMBERS_BETA_EMAILS: freshEmail() })
    expect((await signUp(inBeta, email, undefined, device)).status).toBe(200)
    const user = { id: `g-${email}`, email, verified: true }
    const response = await oauthCallback(auth, network, 'google', user, { device: id })
    expect(redirectOf(response)?.pathname).toBe('/cuenta')

    const statuses = []
    for (let i = 0; i < 3; i++) {
      statuses.push((await signUp(auth, freshEmail(), undefined, device)).status)
    }
    expect(statuses).toEqual([200, 200, 403])
  })

  it('un registro que falla no cuenta', async () => {
    const id = freshDevice()
    for (let i = 0; i < 3; i++) {
      expect((await signUp(auth, freshEmail(), BREACHED_PASSWORD, withDevice(id))).status).toBe(400)
    }
    expect((await signUp(auth, freshEmail(), undefined, withDevice(id))).status).toBe(200)
  })

  describe.each(['google', 'discord'] as const)('con %s', (provider) => {
    const enter = (email: string, device?: string) =>
      oauthCallback(auth, network, provider, verifiedUser(email), { device })

    it.each([
      ['tres cuentas creadas', fillDevice],
      ['tres registros con correo sin cuenta', fillDeviceWithoutAccounts],
      ['dos cuentas creadas y un registro sin cuenta', fillDeviceWithBoth],
    ])('desde un navegador con %s no crea otra y vuelve con el motivo', async (_, fill) => {
      const id = freshDevice()
      await fill(id)
      const email = freshEmail()
      const before = await rowsOf(id)
      // La URL de error del botón (`errorCallbackURL`; /entrar en la app, /error aquí).
      const location = redirectOf(await enter(email, id))
      expect(location?.pathname).toBe('/error')
      expect(location?.searchParams.get('error')).toBe('DEVICE_SIGN_UP_LIMIT')
      expect(await memberCount(email)).toBe(0)
      expect(await rowsOf(id)).toEqual(before)
      expect(mail.to(email)).toHaveLength(0)
    })

    it.each([
      ['tres cuentas creadas', fillDevice],
      ['tres registros con correo sin cuenta', fillDeviceWithoutAccounts],
    ])('desde un navegador con %s entra en una cuenta que ya existe', async (_, fill) => {
      const email = freshEmail()
      expect(redirectOf(await enter(email))?.pathname).toBe('/cuenta')
      const id = freshDevice()
      await fill(id)
      const response = await enter(email, id)
      expect(redirectOf(response)?.pathname).toBe('/cuenta')
      expect(cookieFrom(response, MEMBER_SESSION_COOKIE)).toBeDefined()
      expect(await memberCount(email)).toBe(1)
    })
  })

  it('Google entra en una cuenta con correo y clave desde un navegador lleno', async () => {
    const email = freshEmail()
    await registerVerified(auth, mail, email)
    const id = freshDevice()
    await fillDeviceWithoutAccounts(id)
    const response = await oauthCallback(auth, network, 'google', verifiedUser(email), {
      device: id,
    })
    expect(redirectOf(response)?.pathname).toBe('/cuenta')
    expect(cookieFrom(response, MEMBER_SESSION_COOKIE)).toBeDefined()
    expect(await memberCount(email)).toBe(1)
  })

  it('Google registra desde un navegador libre y deja su fila de registro', async () => {
    const id = freshDevice()
    const email = freshEmail()
    const response = await oauthCallback(
      auth,
      network,
      'google',
      { id: `g-${email}`, email, verified: true },
      { device: id },
    )
    expect(redirectOf(response)?.pathname).toBe('/cuenta')
    expect(await devicesOf(email)).toEqual([
      { device_hash: hashOf(id), ip_hash: expect.any(String), signed_up: true },
    ])
  })
})

describe('registros a la vez desde un mismo navegador', () => {
  type Way = 'correo' | 'google' | 'discord'

  /** Lo que recibe quien se registra: la cuenta o el motivo del límite. */
  async function register(way: Way, id: string): Promise<string | null> {
    const email = freshEmail()
    if (way === 'correo') {
      const response = await signUp(auth, email, undefined, withDevice(id))
      if (response.status === 200) return 'cuenta'
      return ((await response.json()) as { code: string }).code
    }
    const location = redirectOf(
      await oauthCallback(auth, network, way, verifiedUser(email), { device: id }),
    )
    return location?.pathname === '/cuenta' ? 'cuenta' : location!.searchParams.get('error')
  }

  it.each<[string, Way[]]>([
    ['con correo', ['correo', 'correo', 'correo', 'correo', 'correo']],
    ['con Google', ['google', 'google', 'google', 'google', 'google']],
    ['con Discord', ['discord', 'discord', 'discord', 'discord', 'discord']],
    ['por las tres vías', ['correo', 'google', 'discord', 'correo', 'google']],
  ])('%s: entran tres y los demás reciben el motivo', async (_, ways) => {
    const id = freshDevice()
    const results = await holdingMemberInserts(payload, () => ways.map((way) => register(way, id)))

    expect(results.sort()).toEqual([
      'DEVICE_SIGN_UP_LIMIT',
      'DEVICE_SIGN_UP_LIMIT',
      'cuenta',
      'cuenta',
      'cuenta',
    ])
    expect(await rowsOf(id)).toEqual({ devices: 3, notes: 0 })
  })

  it('con dos sitios ya usados entra uno', async () => {
    const id = freshDevice()
    await fillDevice(id, 2)
    const results = await holdingMemberInserts(payload, () =>
      (['correo', 'google', 'discord'] as const).map((way) => register(way, id)),
    )
    expect(results.sort()).toEqual(['DEVICE_SIGN_UP_LIMIT', 'DEVICE_SIGN_UP_LIMIT', 'cuenta'])
    expect(await rowsOf(id)).toEqual({ devices: 3, notes: 0 })
  })

  it.each<Way>(['correo', 'google', 'discord'])(
    'cuenta un registro con %s que termina mientras otro mira el límite',
    async (way) => {
      const id = freshDevice()
      await fillDevice(id, 2)
      let first: Promise<string | null>
      let finish = () => {}
      const held = new Promise<void>((resolve) => (finish = resolve))
      // El primero ya tiene sitio y espera a crear la cuenta.
      const holding = payload.db.drizzle.transaction(async (tx) => {
        await tx.execute(sql`LOCK TABLE member IN SHARE MODE`)
        first = register(way, id)
        await untilSomeoneWaits(tx)
        await held
      })
      try {
        await vi.waitFor(async () => expect(await rowsOf(id)).toEqual({ devices: 2, notes: 1 }))

        const second = await pausingAfterFirstRead(
          payload,
          () => register('google', id),
          async () => {
            finish()
            await holding
            expect(await first).toBe('cuenta')
          },
        )
        expect(second).toBe('DEVICE_SIGN_UP_LIMIT')
      } finally {
        // Si algo falla antes, los inserts no quedan retenidos para las pruebas siguientes.
        finish()
        await holding
      }
      expect(await rowsOf(id)).toEqual({ devices: 3, notes: 0 })
    },
  )

  it('el mismo correo enviado dos veces ocupa un solo sitio, y los dos envíos reciben 200', async () => {
    const id = freshDevice()
    await fillDevice(id, 2)
    const email = freshEmail()
    const responses = await holdingMemberInserts(payload, () =>
      [1, 2].map(() => signUp(auth, email, undefined, withDevice(id))),
    )
    expect(responses.map((response) => response.status)).toEqual([200, 200])
    expect(await rowsOf(id)).toEqual({ devices: 3, notes: 0 })
    expect((await signUp(auth, freshEmail(), undefined, withDevice(id))).status).toBe(403)
  })

  it('con correos que no crean cuenta también cuentan tres', async () => {
    const existing = Array.from({ length: 5 }, freshEmail)
    for (const email of existing) expect((await signUp(auth, email)).status).toBe(200)
    const id = freshDevice()
    const statuses = await Promise.all(
      existing.map(async (email) => (await signUp(auth, email, undefined, withDevice(id))).status),
    )
    expect(statuses.sort()).toEqual([200, 200, 200, 403, 403])
    expect(await rowsOf(id)).toEqual({ devices: 0, notes: 3 })
  })

  it('los que fallan no quitan sitio a los siguientes', async () => {
    const id = freshDevice()
    await Promise.all(
      Array.from({ length: 3 }, () =>
        signUp(auth, freshEmail(), BREACHED_PASSWORD, withDevice(id)),
      ),
    )
    expect(await rowsOf(id)).toEqual({ devices: 0, notes: 0 })
    await fillDevice(id)
  })
})

// La sesión se borra al caducar: la última visita de la cuenta queda en su dispositivo.
describe('la última visita', () => {
  const OLD = '2026-01-01T00:00:00.000Z'
  const rowsOf = async (email: string) =>
    (
      await payload.db.drizzle.execute(sql`
        SELECT d.last_seen_at > now() - interval '1 minute' AS today FROM member_device d
        JOIN member m ON m.id = d.member_id WHERE m.email = ${email}`)
    ).rows

  /** Una sesión abierta en un navegador hace tiempo; `due`, si ya le toca renovarse. */
  async function session(due: boolean) {
    const email = freshEmail()
    const id = randomBytes(32).toString('base64url')
    await registerVerified(auth, mail, email)
    await payload.db.drizzle.execute(sql`
      DELETE FROM member_device WHERE member_id = (SELECT id FROM member WHERE email = ${email})`)
    const response = await signIn(auth, email, undefined, {
      headers: { cookie: `${DEVICE_COOKIE}=${id}` },
    })
    await payload.db.drizzle.execute(sql`
      UPDATE member_device SET last_seen_at = ${OLD}
      WHERE member_id = (SELECT id FROM member WHERE email = ${email})`)
    if (due) {
      await payload.db.drizzle.execute(sql`
        UPDATE member_session SET expires_at = now() + interval '10 days'
        WHERE user_id = (SELECT id FROM member WHERE email = ${email})`)
    }
    return { email, id, cookie: cookieFrom(response, MEMBER_SESSION_COOKIE)! }
  }
  const visit = (cookie: string) => auth.api.getSession({ headers: new Headers({ cookie }) })

  it('se apunta al renovarse la sesión, en el dispositivo desde el que se visita', async () => {
    const { email, id, cookie } = await session(true)
    expect(await visit(`${cookie}; ${DEVICE_COOKIE}=${id}`)).not.toBeNull()
    expect(await rowsOf(email)).toEqual([{ today: true }])
  })

  it('sin renovarse no escribe nada', async () => {
    const { email, id, cookie } = await session(false)
    expect(await visit(`${cookie}; ${DEVICE_COOKIE}=${id}`)).not.toBeNull()
    expect(await rowsOf(email)).toEqual([{ today: false }])
  })

  it('desde un navegador sin marca, o con otra, no apunta ni estrena un dispositivo', async () => {
    for (const other of ['', `; ${DEVICE_COOKIE}=${randomBytes(32).toString('base64url')}`]) {
      const { email, cookie } = await session(true)
      expect(await visit(`${cookie}${other}`)).not.toBeNull()
      expect(await rowsOf(email)).toEqual([{ today: false }])
    }
  })
})

import { randomInt } from 'node:crypto'

import { sql } from '@payloadcms/db-postgres'
import { captureException } from '@sentry/nextjs'
import type { Payload } from 'payload'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'

import { MEMBER_SESSION_COOKIE } from '@/lib/members/auth'
import {
  emailSignUpOpen,
  emailSignUpsToday,
  returnSignUpSlot,
  signUpKeys,
  takeSignUpSlot,
} from '@/lib/members/sign-up-cap'

import {
  BREACHED_PASSWORD,
  SECRET,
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

vi.mock('@sentry/nextjs', async (original) => ({
  ...(await original<typeof import('@sentry/nextjs')>()),
  captureException: vi.fn(),
}))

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
  vi.mocked(captureException).mockClear()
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

// SA-09: la segunda mitad del cupo del día es para redes que hoy no han registrado a nadie, una
// cuenta por red. Con un tope del doble de lo gastado, la primera mitad está justo llena.
describe('reserva del cupo para redes nuevas (SA-09)', () => {
  const used = () => emailSignUpsToday(payload.db.drizzle)

  /** Una instancia con la primera mitad del cupo ya gastada. */
  async function halfFull() {
    // La base puede empezar el día vacía: con dos registros, la reserva tiene al menos dos sitios.
    for (let i = 0; i < 2; i++) {
      expect((await signUp(capAt(1_000_000), freshEmail())).status).toBe(200)
    }
    return capAt((await used()) * 2)
  }
  const statusFrom = async (auth: ReturnType<typeof authFor>, ip: string) =>
    (await signUp(auth, freshEmail(), undefined, { ip })).status

  it('una red nueva entra una vez; la segunda recibe SIGN_UP_CLOSED sin crear nada', async () => {
    const auth = await halfFull()
    const ip = freshIp()
    expect(await statusFrom(auth, ip)).toBe(200)

    const before = await used()
    const email = freshEmail()
    const closed = await signUp(auth, email, undefined, { ip })
    expect(closed.status).toBe(403)
    expect(await closed.json()).toMatchObject({ code: 'SIGN_UP_CLOSED' })
    expect(await memberCount(email)).toBe(0)
    expect(mail.to(email)).toHaveLength(0)
    expect(await used()).toBe(before)
  })

  it('quien se registró en la primera mitad no entra en la reserva', async () => {
    const ip = freshIp()
    expect(await statusFrom(capAt(1_000_000), ip)).toBe(200)

    expect(await statusFrom(await halfFull(), ip)).toBe(403)
  })

  it('en IPv6 la red es el /48: otro /64 suyo no cuenta como red nueva', async () => {
    const auth = await halfFull()
    const group = () => randomInt(0x1000, 0x10000).toString(16)
    const network = `2001:${group()}:${group()}`
    expect(await statusFrom(auth, `${network}:1::1`)).toBe(200)

    expect(await statusFrom(auth, `${network}:2::1`)).toBe(403)
    expect(await statusFrom(auth, `2001:${group()}:${group()}:1::1`)).toBe(200)
  })

  it('sin IP conocida entra en la primera mitad, nunca en la reserva', async () => {
    // Directo: sin IP, Better Auth junta todas las peticiones en su propio límite de 3.
    const db = payload.db.drizzle
    expect((await signUp(capAt(1_000_000), freshEmail())).status).toBe(200)
    const before = await used()
    const keys = signUpKeys(SECRET, null, Date.now())

    expect(await takeSignUpSlot(db, keys, { perDay: before * 2, perIp: 10 })).toBe(false)
    expect(await used()).toBe(before)
    expect(await takeSignUpSlot(db, keys, { perDay: before * 2 + 2, perIp: 10 })).toBe(true)
    expect(await used()).toBe(before + 1)

    await returnSignUpSlot(db, keys)
    expect(await used()).toBe(before)
  })
})

describe('registros a la vez (SA-09)', () => {
  const together = (auth: ReturnType<typeof authFor>, ips: string[]) =>
    Promise.all(
      ips.map(async (ip) => {
        const response = await signUp(auth, freshEmail(), undefined, { ip })
        return { status: response.status, body: (await response.json()) as { code?: string } }
      }),
    )
  const expectOneIn = (results: Awaited<ReturnType<typeof together>>) => {
    expect(results.filter((r) => r.status === 200)).toHaveLength(1)
    for (const refused of results.filter((r) => r.status !== 200)) {
      expect(refused).toMatchObject({ status: 403, body: { code: 'SIGN_UP_CLOSED' } })
    }
  }

  it('con un solo hueco en el día entra uno', async () => {
    const today = await emailSignUpsToday(payload.db.drizzle)

    expectOneIn(await together(capAt(today + 1), Array.from({ length: 6 }, freshIp)))
    expect(await emailSignUpsToday(payload.db.drizzle)).toBe(today + 1)
  })

  it('con un solo hueco en la IP entra uno', async () => {
    const auth = authFor(payload, { MEMBERS_EMAIL_SIGNUPS_PER_IP_PER_DAY: '1' })
    const ip = freshIp()

    expectOneIn(await together(auth, [ip, ip, ip]))
  })

  it('desde una red nueva, en la reserva entra uno', async () => {
    expect((await signUp(capAt(1_000_000), freshEmail())).status).toBe(200)
    const auth = capAt((await emailSignUpsToday(payload.db.drizzle)) * 2)
    const ip = freshIp()

    expectOneIn(await together(auth, [ip, ip, ip]))
  })
})

describe('el cupo de un registro que no crea la cuenta (SA-09)', () => {
  // Un trigger tumba la escritura que cumple la condición, como un error de la base a esa altura.
  async function failOn(event: 'insert' | 'update', table: string, condition: string) {
    const name = `h11_falla_${table}`
    const db = payload.db.drizzle
    await db.execute(
      sql.raw(`create or replace function ${name}() returns trigger language plpgsql as
        $$ begin if ${condition} then raise exception 'fallo de prueba'; end if; return new; end $$`),
    )
    await db.execute(
      sql.raw(
        `create or replace trigger ${name} before ${event} on ${table} for each row execute function ${name}()`,
      ),
    )
    return () => db.execute(sql.raw(`drop function ${name}() cascade`))
  }
  const used = () => emailSignUpsToday(payload.db.drizzle)

  it.each([
    ['member', "new.email like 'falla-%'"],
    [
      'member_account',
      "exists (select 1 from member m where m.id = new.user_id and m.email like 'falla-%')",
    ],
  ] as const)('un error de la base al guardar en %s lo devuelve', async (table, condition) => {
    const auth = authFor(payload, { MEMBERS_EMAIL_SIGNUPS_PER_IP_PER_DAY: '1' })
    const ip = freshIp()
    const before = await used()
    const email = `falla-${freshEmail()}`
    const restore = await failOn('insert', table, condition)
    try {
      const failed = await signUp(auth, email, undefined, { ip }).then(
        (response) => response.status,
        () => 500,
      )
      expect(failed).toBeGreaterThanOrEqual(400)
    } finally {
      await restore()
    }

    expect(mail.to(email)).toHaveLength(0)
    expect(await used()).toBe(before)
    // El único hueco de la IP sigue libre.
    expect((await signUp(auth, freshEmail(), undefined, { ip })).status).toBe(200)
    expect(await used()).toBe(before + 1)
  })

  it('una clave rechazada devuelve el cupo entero', async () => {
    const auth = authFor(payload, { MEMBERS_EMAIL_SIGNUPS_PER_IP_PER_DAY: '1' })
    const ip = freshIp()
    const before = await used()

    expect((await signUp(auth, freshEmail(), BREACHED_PASSWORD, { ip })).status).toBe(400)

    expect(await used()).toBe(before)
    expect((await signUp(auth, freshEmail(), undefined, { ip })).status).toBe(200)
  })

  it('si la base no deja devolverlo, la respuesta es la misma y queda en Sentry', async () => {
    const auth = capAt(1_000_000)
    const email = freshEmail()
    expect((await signUp(auth, email)).status).toBe(200)
    // Solo devolver el cupo baja un contador del registro.
    const restore = await failOn(
      'update',
      'member_rate_limit',
      "new.key like 'signup-day:%' and new.count < old.count",
    )
    try {
      expect((await signUp(auth, email)).status).toBe(200)
    } finally {
      await restore()
    }

    expect(captureException).toHaveBeenCalledWith(expect.anything(), {
      tags: { operation: 'sign-up-slot-return' },
    })
  })

  it('borrar la cuenta no devuelve el cupo: su correo ya salió', async () => {
    const email = freshEmail()
    expect((await signUp(capAt(1_000_000), email)).status).toBe(200)
    const before = await used()

    await payload.db.drizzle.execute(sql`delete from member where email = ${email}`)

    expect(await used()).toBe(before)
  })
})

// Un correo que no crea cuenta (ya registrado o fuera de la beta) no envía nada, así que no gasta
// el cupo del día; en su IP y en su red cuenta como cualquier registro.
describe('un correo ya registrado o fuera de la beta (SA-09)', () => {
  const used = () => emailSignUpsToday(payload.db.drizzle)

  /** Lo que ve quien llama, sin lo que cambia en cada petición: ids, fechas, correo y cookie. */
  async function seen(response: Response, email: string) {
    const body = (await response.text())
      .replaceAll(email, '<correo>')
      .replaceAll(/\d{4}-\d\d-\d\dT[\d:.]+Z/g, '<fecha>')
      .replaceAll(/"id":"[^"]+"/g, '"id":"<id>"')
    const headers = [...response.headers].map(([name, value]) => [
      name,
      name === 'set-cookie' ? value.replace(/=[^;]*/, '') : value,
    ])
    return { status: response.status, body, headers }
  }

  /** Dos registros seguidos desde una IP nueva: el del correo que se mira y uno nuevo. */
  async function twice(auth: ReturnType<typeof authFor>, email: string) {
    const ip = freshIp()
    const next = freshEmail()
    return [
      await seen(await signUp(auth, email, undefined, { ip }), email),
      await seen(await signUp(auth, next, undefined, { ip }), next),
    ]
  }

  async function registered() {
    const email = freshEmail()
    expect((await signUp(capAt(1_000_000), email)).status).toBe(200)
    mail.messages.length = 0
    return email
  }

  // Los topes de cada momento del día se calculan sobre lo gastado justo antes de cada vuelta.
  it.each([
    ['en la primera mitad', async () => ({ perDay: 1_000_000, perIp: 10 }), [200, 200]],
    ['al llenarse la IP', async () => ({ perDay: 1_000_000, perIp: 1 }), [200, 403]],
    ['en la reserva', async () => ({ perDay: (await used()) * 2, perIp: 10 }), [200, 403]],
    ['con el día lleno', async () => ({ perDay: await used(), perIp: 10 }), [403, 403]],
  ])('%s responde igual que un correo nuevo', async (_, limitsNow, statuses) => {
    const known = await registered()
    const answers = []
    for (const kind of ['nuevo', 'registrado', 'fuera'] as const) {
      const email = kind === 'registrado' ? known : freshEmail()
      const { perDay, perIp } = await limitsNow()
      const auth = authFor(payload, {
        MEMBERS_EMAIL_SIGNUPS_PER_DAY: String(perDay),
        MEMBERS_EMAIL_SIGNUPS_PER_IP_PER_DAY: String(perIp),
        // Con una lista ajena, los dos correos de esta vuelta quedan fuera de la beta.
        ...(kind === 'fuera' && { MEMBERS_ENABLED: '1', MEMBERS_BETA_EMAILS: freshEmail() }),
      })
      answers.push(await twice(auth, email))
      if (kind !== 'nuevo') expect(mail.to(email)).toHaveLength(0)
    }

    expect(answers[0]!.map((answer) => answer.status)).toEqual(statuses)
    expect(answers[1]).toEqual(answers[0])
    expect(answers[2]).toEqual(answers[0])
  })

  it('no gasta el cupo del día', async () => {
    const known = await registered()
    const before = await used()
    const auth = capAt(before + 1)
    expect((await signUp(auth, known)).status).toBe(200)

    expect(await used()).toBe(before)
    expect((await signUp(auth, freshEmail())).status).toBe(200)
  })

  it('varios a la vez desde una red nueva: en la reserva responde bien uno', async () => {
    const emails = [await registered(), await registered(), await registered()]
    const auth = capAt((await used()) * 2)
    const ip = freshIp()

    const statuses = await Promise.all(
      emails.map(async (email) => (await signUp(auth, email, undefined, { ip })).status),
    )

    expect(statuses.sort()).toEqual([200, 403, 403])
  })
})

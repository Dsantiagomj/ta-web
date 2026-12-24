import { randomInt, randomUUID } from 'node:crypto'

import { sql } from '@payloadcms/db-postgres'
import { eq } from '@payloadcms/db-postgres/drizzle'
import { captureException } from '@sentry/nextjs'
import type { Payload } from 'payload'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'

import { MEMBER_SESSION_COOKIE } from '@/lib/members/auth'
import { GIFT_ENDS } from '@/lib/members/gift'
import { member, memberEntitlement } from '@/lib/members/schema'
import { giveSignUpGift, hasSignUpGift } from '@/lib/members/sign-up-gift'
import { getViewer } from '@/lib/members/viewer'

import {
  authFor,
  cookieFrom,
  fakeNetwork,
  follow,
  freshEmail,
  oauthCallback,
  recordEmails,
  signIn,
  signUp,
} from './fixtures/member-auth-harness'
import { startPayload } from './payload'

vi.mock('@sentry/nextjs', async (original) => ({
  ...(await original<typeof import('@sentry/nextjs')>()),
  captureException: vi.fn(),
}))

// El regalo de Navidad: toda cuenta creada hasta el 31 de diciembre nace con Premium hasta ese
// día. El reloj va fijo, así que las pruebas dicen lo mismo cuando la fecha pase.
const DAY = new Date('2026-12-25T12:00:00Z')
const PROVIDERS = {
  GOOGLE_CLIENT_ID: 'google-id',
  GOOGLE_CLIENT_SECRET: 'google-secret',
  DISCORD_CLIENT_ID: 'discord-id',
  DISCORD_CLIENT_SECRET: 'discord-secret',
}

let payload: Payload
let mail: ReturnType<typeof recordEmails>
let network: ReturnType<typeof fakeNetwork>

const db = () => payload.db.drizzle
const authOn = (now: Date, env: Record<string, string> = {}) =>
  authFor(payload, { MEMBERS_GIFT_DISABLED: '', ...PROVIDERS, ...env }, { now: () => now })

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

const rightsOf = (email: string) =>
  db()
    .select({
      source: memberEntitlement.source,
      plan: memberEntitlement.plan,
      status: memberEntitlement.status,
      currentPeriodEnd: memberEntitlement.currentPeriodEnd,
      providerRef: memberEntitlement.providerRef,
    })
    .from(memberEntitlement)
    .innerJoin(member, eq(member.id, memberEntitlement.memberId))
    .where(eq(member.email, email))

const GIFT = {
  source: 'manual',
  plan: 'navidad-2026',
  status: 'active',
  currentPeriodEnd: new Date('2026-12-31T23:59:59.999+01:00'),
  providerRef: null,
}

const profile = (email: string) => ({
  id: String(randomInt(1, 2 ** 47)),
  email,
  verified: true,
})

async function insertMember(): Promise<{ id: string; email: string }> {
  const id = randomUUID()
  const email = freshEmail()
  await db().insert(member).values({ id, name: 'Miembro', email })
  return { id, email }
}

/** Un trigger tumba los inserts de `table` de los correos «falla-…». */
async function failInserts(table: 'member_account' | 'member_entitlement') {
  const column = table === 'member_account' ? 'user_id' : 'member_id'
  await db().execute(
    sql.raw(`create or replace function falla_regalo() returns trigger language plpgsql as
      $$ begin
        if exists (select 1 from member m where m.id = new.${column} and m.email like 'falla-%')
        then raise exception 'fallo de prueba'; end if;
        return new;
      end $$`),
  )
  await db().execute(
    sql.raw(`create or replace trigger falla_regalo before insert on ${table}
      for each row execute function falla_regalo()`),
  )
  return () => db().execute(sql.raw('drop function falla_regalo() cascade'))
}

describe('el regalo de Navidad al crear la cuenta', () => {
  it('con correo: la cuenta nace con el derecho y la primera sesión ya es Premium', async () => {
    const auth = authOn(DAY)
    const email = freshEmail()
    expect((await signUp(auth, email)).status).toBe(200)
    expect(await rightsOf(email)).toEqual([GIFT])

    const opened = await follow(auth, mail.to(email, 'verification')[0]!.url)
    const cookie = cookieFrom(opened, MEMBER_SESSION_COOKIE)!
    const viewer = await getViewer(new Headers({ cookie }), { auth, db: db(), now: DAY })
    expect(viewer).toMatchObject({ signedIn: true, premium: true, plan: 'premium' })
  })

  it.each(['google', 'discord'] as const)(
    'con %s: la sesión que abre el registro ya es Premium, y volver a entrar no regala otro',
    async (provider) => {
      const auth = authOn(DAY)
      const user = profile(freshEmail())
      const response = await oauthCallback(auth, network, provider, user)
      const cookie = cookieFrom(response, MEMBER_SESSION_COOKIE)!
      const viewer = await getViewer(new Headers({ cookie }), { auth, db: db(), now: DAY })
      expect(viewer).toMatchObject({ signedIn: true, premium: true })

      await oauthCallback(auth, network, provider, user)
      expect(await rightsOf(user.email)).toEqual([GIFT])
    },
  )

  it('el regalo se acaba solo: pasado el fin, la misma sesión ya no es Premium', async () => {
    const auth = authOn(DAY)
    const response = await oauthCallback(auth, network, 'google', profile(freshEmail()))
    const headers = new Headers({ cookie: cookieFrom(response, MEMBER_SESSION_COOKIE)! })
    expect(await getViewer(headers, { auth, db: db(), now: GIFT_ENDS })).toMatchObject({
      premium: false,
      plan: 'lapsed',
    })
  })

  it('registrar otra vez el mismo correo no añade nada', async () => {
    const auth = authOn(DAY)
    const email = freshEmail()
    await signUp(auth, email)
    expect((await signUp(auth, email)).status).toBe(200)
    expect(await rightsOf(email)).toEqual([GIFT])
  })

  it('desde el instante del fin, una cuenta nueva nace gratis', async () => {
    const email = freshEmail()
    expect((await signUp(authOn(GIFT_ENDS), email)).status).toBe(200)
    expect(await rightsOf(email)).toEqual([])
  })

  it('apagado con MEMBERS_GIFT_DISABLED=1, tampoco se regala', async () => {
    const email = freshEmail()
    expect((await signUp(authOn(DAY, { MEMBERS_GIFT_DISABLED: '1' }), email)).status).toBe(200)
    expect(await rightsOf(email)).toEqual([])
  })
})

describe('si el regalo falla', () => {
  it('el registro sigue, y a Sentry llega el fallo sin datos de la persona', async () => {
    const auth = authOn(DAY)
    const email = `falla-${freshEmail()}`
    const restore = await failInserts('member_entitlement')
    try {
      expect((await signUp(auth, email)).status).toBe(200)
    } finally {
      await restore()
    }
    expect(await rightsOf(email)).toEqual([])
    const [{ id }] = await db()
      .select({ id: member.id })
      .from(member)
      .where(eq(member.email, email))

    expect(captureException).toHaveBeenCalledTimes(1)
    const [error, hint] = vi.mocked(captureException).mock.calls[0]!
    expect(hint).toEqual({ tags: { operation: 'sign-up-gift' } })
    const { message, stack, cause } = error as Error
    expect(message).toContain('P0001')
    expect(cause).toBeUndefined()
    for (const text of [message, stack]) {
      expect(text).not.toContain(email)
      expect(text).not.toContain(id)
    }

    await follow(auth, mail.to(email, 'verification')[0]!.url)
    expect((await signIn(auth, email)).status).toBe(200)
  })

  it('con el miembro bloqueado por otra transacción, no espera más de unos segundos', async () => {
    const { id, email } = await insertMember()
    await db().transaction(async (tx) => {
      await tx.execute(sql`select 1 from member where id = ${id} for update`)
      const started = Date.now()
      await giveSignUpGift(db(), { memberId: id, env: {}, now: DAY })
      expect(Date.now() - started).toBeLessThan(5_000)
    })
    expect(captureException).toHaveBeenCalledTimes(1)
    expect(await rightsOf(email)).toEqual([])
  })
})

describe('nunca dos regalos, ni uno sin cuenta', () => {
  it.each(['correo', 'google'] as const)(
    'si el registro con %s se deshace, el derecho se va con el miembro',
    async (method) => {
      const auth = authOn(DAY)
      const email = `falla-${freshEmail()}`
      const count = async () => {
        const { rows } = await db().execute(
          sql`select count(*)::int as n from member_entitlement where plan = 'navidad-2026'`,
        )
        return (rows[0] as { n: number }).n
      }
      const before = await count()
      const restore = await failInserts('member_account')
      try {
        const attempt =
          method === 'correo'
            ? signUp(auth, email)
            : oauthCallback(auth, network, 'google', profile(email))
        await attempt.catch(() => undefined)
      } finally {
        await restore()
      }
      expect(await db().select().from(member).where(eq(member.email, email))).toEqual([])
      expect(await count()).toBe(before)
      expect(captureException).not.toHaveBeenCalled()
    },
  )

  it('varios a la vez para la misma cuenta dejan un solo derecho', async () => {
    const { id, email } = await insertMember()
    const give = () => giveSignUpGift(db(), { memberId: id, env: {}, now: DAY })
    await Promise.all([give(), give(), give(), give()])
    expect(await rightsOf(email)).toEqual([GIFT])
  })

  it('uno revocado no vuelve', async () => {
    const { id, email } = await insertMember()
    await giveSignUpGift(db(), { memberId: id, env: {}, now: DAY })
    await db()
      .update(memberEntitlement)
      .set({ status: 'revoked' })
      .where(eq(memberEntitlement.memberId, id))
    await giveSignUpGift(db(), { memberId: id, env: {}, now: DAY })
    expect(await rightsOf(email)).toEqual([{ ...GIFT, status: 'revoked' }])
  })

  it('para un miembro que ya no existe no hace nada ni avisa', async () => {
    await giveSignUpGift(db(), { memberId: randomUUID(), env: {}, now: DAY })
    expect(captureException).not.toHaveBeenCalled()
  })
})

describe('hasSignUpGift, para la bienvenida', () => {
  it('sí con el regalo vigente; no sin él, revocado, terminado o con otro Premium', async () => {
    const gifted = await insertMember()
    const other = await insertMember()
    await giveSignUpGift(db(), { memberId: gifted.id, env: {}, now: DAY })
    await db()
      .insert(memberEntitlement)
      .values({
        memberId: other.id,
        source: 'manual',
        plan: 'beta',
        status: 'active',
        currentPeriodEnd: new Date('2027-06-01T00:00:00Z'),
      })
    expect(await hasSignUpGift(db(), gifted.email, DAY)).toBe(true)
    expect(await hasSignUpGift(db(), gifted.email, GIFT_ENDS)).toBe(false)
    expect(await hasSignUpGift(db(), other.email, DAY)).toBe(false)
    await db()
      .update(memberEntitlement)
      .set({ status: 'revoked' })
      .where(eq(memberEntitlement.memberId, gifted.id))
    expect(await hasSignUpGift(db(), gifted.email, DAY)).toBe(false)
  })
})

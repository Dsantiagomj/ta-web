import { randomUUID } from 'node:crypto'

import { asc, eq } from '@payloadcms/db-postgres/drizzle'
import { testUtils } from 'better-auth/plugins'
import type { Payload } from 'payload'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import { createMemberAuth } from '@/lib/members/auth'
import {
  CLOSED_BY_DEVICE_LIMIT,
  CLOSED_SESSION_KEEP_MS,
  closedSessionReason,
  hashSessionToken,
} from '@/lib/members/closed-sessions'
import { memberClosedSession, memberEntitlement, memberSession } from '@/lib/members/schema'
import { trimFreeSessions } from '@/lib/members/session-limit'

import { startPayload } from './payload'

// SESS-1 (S21): una cuenta gratis conserva solo sus MEMBERS_FREE_SESSIONS sesiones más nuevas (2
// sin la variable); entrar en un dispositivo más cierra la más vieja. Premium no tiene límite.
const SECRET = 'secreto-de-pruebas-de-integracion-de-miembros-0123456789'
const ORIGIN = 'http://localhost:3000'

let payload: Payload

function authWith(extra: Record<string, string> = {}) {
  return createMemberAuth(payload.db.drizzle, {
    env: { BETTER_AUTH_SECRET: SECRET, BETTER_AUTH_URL: ORIGIN, ...extra },
    plugins: [testUtils()],
  })
}

type TestAuth = ReturnType<typeof authWith>

async function newMember(auth: TestAuth) {
  const { test } = await auth.$context
  const id = randomUUID()
  return test.saveUser(
    test.createUser({ id, email: `limite-${id}@torrentearcano.test`, name: 'Miembro' }),
  )
}

/** Entra `count` veces, una tras otra, como quien abre la cuenta en otros tantos dispositivos. */
async function signInTimes(auth: TestAuth, userId: string, count: number) {
  const { test } = await auth.$context
  const logins = []
  for (let i = 0; i < count; i += 1) logins.push(await test.login({ userId }))
  return logins
}

async function liveTokens(userId: string): Promise<string[]> {
  const rows = await payload.db.drizzle
    .select({ token: memberSession.token })
    .from(memberSession)
    .where(eq(memberSession.userId, userId))
    .orderBy(asc(memberSession.createdAt))
  return rows.map((row) => row.token)
}

async function signedIn(auth: TestAuth, headers: Headers): Promise<boolean> {
  const response = await auth.handler(
    new Request(`${ORIGIN}/api/auth/get-session?disableCookieCache=true`, { headers }),
  )
  return (await response.json()) !== null
}

async function grant(memberId: string, end: Date | null) {
  await payload.db.drizzle.insert(memberEntitlement).values({
    memberId,
    source: 'manual',
    plan: 'beta',
    status: 'active',
    currentPeriodEnd: end,
  })
}

/** Una sesión escrita a mano, para fijar su hora de creación y su caducidad. */
async function seedSession(userId: string, id: string, createdAt: Date, expiresAt: Date) {
  await payload.db.drizzle.insert(memberSession).values({
    id,
    userId,
    token: `token-${randomUUID()}`,
    createdAt,
    updatedAt: createdAt,
    expiresAt,
  })
}

async function liveIds(userId: string): Promise<string[]> {
  const rows = await payload.db.drizzle
    .select({ id: memberSession.id })
    .from(memberSession)
    .where(eq(memberSession.userId, userId))
  return rows.map((row) => row.id).sort()
}

beforeAll(async () => {
  payload = await startPayload()
})

afterAll(async () => {
  await payload.destroy()
})

describe('límite de dispositivos de las cuentas gratis (SESS-1)', () => {
  it('sin MEMBERS_FREE_SESSIONS una cuenta gratis conserva 2 dispositivos: entrar en un tercero cierra el más viejo', async () => {
    const auth = authWith()
    const member = await newMember(auth)
    const [pc, phone, tablet] = await signInTimes(auth, member.id, 3)

    expect(await liveTokens(member.id)).toEqual([phone!.token, tablet!.token])
    expect(await signedIn(auth, pc!.headers)).toBe(false)
    expect(await signedIn(auth, phone!.headers)).toBe(true)
    expect(await signedIn(auth, tablet!.headers)).toBe(true)
  })

  it('con MEMBERS_FREE_SESSIONS=1 queda solo el dispositivo más nuevo', async () => {
    const auth = authWith({ MEMBERS_FREE_SESSIONS: '1' })
    const member = await newMember(auth)
    const [pc, phone] = await signInTimes(auth, member.id, 2)

    expect(await liveTokens(member.id)).toEqual([phone!.token])
    expect(await signedIn(auth, pc!.headers)).toBe(false)
    expect(await signedIn(auth, phone!.headers)).toBe(true)
  })

  it('un miembro Premium conserva todos sus dispositivos', async () => {
    const auth = authWith({ MEMBERS_FREE_SESSIONS: '1' })
    const member = await newMember(auth)
    await grant(member.id, null)
    const logins = await signInTimes(auth, member.id, 4)

    expect(await liveTokens(member.id)).toEqual(logins.map((login) => login.token))
  })

  it('un Premium terminado tiene el límite de una cuenta gratis', async () => {
    const auth = authWith({ MEMBERS_FREE_SESSIONS: '1' })
    const member = await newMember(auth)
    await grant(member.id, new Date(Date.now() - 60_000))
    const [, phone] = await signInTimes(auth, member.id, 2)

    expect(await liveTokens(member.id)).toEqual([phone!.token])
  })

  it('el límite cuenta las sesiones de cada miembro por separado', async () => {
    const auth = authWith({ MEMBERS_FREE_SESSIONS: '1' })
    const first = await newMember(auth)
    const second = await newMember(auth)
    const [mine] = await signInTimes(auth, first.id, 1)
    const [theirs] = await signInTimes(auth, second.id, 1)

    expect(await liveTokens(first.id)).toEqual([mine!.token])
    expect(await liveTokens(second.id)).toEqual([theirs!.token])
  })

  it('a igual hora de creación se queda la sesión que se acaba de abrir', async () => {
    const auth = authWith()
    const member = await newMember(auth)
    const now = new Date()
    const at = new Date(now.getTime() - 1000)
    const later = new Date(now.getTime() + 24 * 60 * 60 * 1000)
    const [a, b, c] = [`a-${randomUUID()}`, `b-${randomUUID()}`, `c-${randomUUID()}`]
    for (const id of [a, b, c]) await seedSession(member.id, id, at, later)

    const closed = await trimFreeSessions(payload.db.drizzle, {
      memberId: member.id,
      currentId: a,
      limit: 2,
      now,
    })

    expect(closed).toBe(1)
    expect(await liveIds(member.id)).toEqual([a, c].sort())
  })

  it('una sesión caducada no cuenta y se borra, aunque sea la más nueva', async () => {
    const auth = authWith()
    const member = await newMember(auth)
    const now = new Date()
    const later = new Date(now.getTime() + 24 * 60 * 60 * 1000)
    const [old, current, expired] = [`o-${randomUUID()}`, `c-${randomUUID()}`, `e-${randomUUID()}`]
    await seedSession(member.id, old, new Date(now.getTime() - 3000), later)
    await seedSession(member.id, current, new Date(now.getTime() - 2000), later)
    await seedSession(
      member.id,
      expired,
      new Date(now.getTime() - 1000),
      new Date(now.getTime() - 1),
    )

    await trimFreeSessions(payload.db.drizzle, {
      memberId: member.id,
      currentId: current,
      limit: 2,
      now,
    })

    expect(await liveIds(member.id)).toEqual([old, current].sort())
  })

  it('entradas a la vez nunca dejan más sesiones que el límite ni dejan al miembro sin ninguna', async () => {
    for (const [extra, limit] of [
      [{ MEMBERS_FREE_SESSIONS: '1' }, 1],
      [{}, 2],
    ] as const) {
      const auth = authWith(extra)
      const member = await newMember(auth)
      const { test } = await auth.$context
      await Promise.all(Array.from({ length: 6 }, () => test.login({ userId: member.id })))

      const left = (await liveTokens(member.id)).length
      expect(left).toBeGreaterThanOrEqual(1)
      expect(left).toBeLessThanOrEqual(limit)
    }
  })

  it('dos recortes a la vez sobre sesiones de la misma hora nunca dejan al miembro sin ninguna', async () => {
    const auth = authWith()
    const now = new Date()
    const at = new Date(now.getTime() - 1000)
    const later = new Date(now.getTime() + 24 * 60 * 60 * 1000)
    // La carrera depende de que los dos borrados se solapen: se repite para que se dé.
    for (let round = 0; round < 40; round += 1) {
      const member = await newMember(auth)
      const [a, b] = [`a-${randomUUID()}`, `b-${randomUUID()}`]
      for (const id of [a, b]) await seedSession(member.id, id, at, later)

      const trim = (currentId: string) =>
        trimFreeSessions(payload.db.drizzle, { memberId: member.id, currentId, limit: 1, now })
      await Promise.all([trim(a), trim(b)])

      expect(await liveIds(member.id)).toHaveLength(1)
    }
  })
})

// LOCK-4 (S21): el servidor recuerda qué sesiones cerró el límite, para que /entrar avise en el
// navegador que se quedó fuera. Guarda un hash del token, nunca el token.
describe('el motivo de una sesión cerrada por el límite (LOCK-4)', () => {
  const reasonOf = (token: string) => closedSessionReason(payload.db.drizzle, token)

  it('la sesión que cierra el límite queda con su motivo; las abiertas no tienen ninguno', async () => {
    const auth = authWith()
    const member = await newMember(auth)
    const logins = await signInTimes(auth, member.id, 3)
    // Cuál cierra depende de la hora de creación (dos entradas en el mismo milisegundo se
    // desempatan por id): se mira cuál ya no está y se espera su motivo, y solo el suyo.
    const live = await liveTokens(member.id)
    const closed = logins.filter((login) => !live.includes(login.token))
    expect(closed).toHaveLength(1)

    for (const login of logins) {
      expect(await reasonOf(login.token)).toBe(
        live.includes(login.token) ? null : CLOSED_BY_DEVICE_LIMIT,
      )
    }
    const stored = await payload.db.drizzle
      .select({ tokenHash: memberClosedSession.tokenHash })
      .from(memberClosedSession)
      .where(eq(memberClosedSession.memberId, member.id))
    expect(stored).toEqual([{ tokenHash: hashSessionToken(closed[0]!.token) }])
    expect(stored[0]!.tokenHash).not.toContain(closed[0]!.token)
  })

  it('una sesión caducada que el recorte borra no se apunta como cerrada por el límite', async () => {
    const auth = authWith()
    const member = await newMember(auth)
    const now = new Date()
    const later = new Date(now.getTime() + 24 * 60 * 60 * 1000)
    const [current, expired] = [`c-${randomUUID()}`, `e-${randomUUID()}`]
    await seedSession(member.id, current, new Date(now.getTime() - 2000), later)
    await seedSession(
      member.id,
      expired,
      new Date(now.getTime() - 1000),
      new Date(now.getTime() - 1),
    )
    const [expiredRow] = await payload.db.drizzle
      .select({ token: memberSession.token })
      .from(memberSession)
      .where(eq(memberSession.id, expired))

    await trimFreeSessions(payload.db.drizzle, {
      memberId: member.id,
      currentId: current,
      limit: 2,
      now,
    })

    expect(await liveIds(member.id)).toEqual([current])
    expect(await reasonOf(expiredRow!.token)).toBeNull()
  })

  it('un Premium no pierde sesiones y no se apunta ninguna', async () => {
    const auth = authWith({ MEMBERS_FREE_SESSIONS: '1' })
    const member = await newMember(auth)
    await grant(member.id, null)
    const logins = await signInTimes(auth, member.id, 3)

    for (const login of logins) expect(await reasonOf(login.token)).toBeNull()
  })

  it('el recorte olvida los cierres más viejos que una sesión, solo los de ese miembro', async () => {
    const auth = authWith({ MEMBERS_FREE_SESSIONS: '1' })
    const member = await newMember(auth)
    const other = await newMember(auth)
    const old = new Date(Date.now() - CLOSED_SESSION_KEEP_MS - 60_000)
    // Tokens nuevos en cada ejecución: la base de las pruebas se reutiliza.
    const [mine, theirs] = [`viejo-mio-${randomUUID()}`, `viejo-otro-${randomUUID()}`]
    await payload.db.drizzle.insert(memberClosedSession).values([
      {
        tokenHash: hashSessionToken(mine),
        memberId: member.id,
        reason: CLOSED_BY_DEVICE_LIMIT,
        closedAt: old,
      },
      {
        tokenHash: hashSessionToken(theirs),
        memberId: other.id,
        reason: CLOSED_BY_DEVICE_LIMIT,
        closedAt: old,
      },
    ])

    await signInTimes(auth, member.id, 2)

    expect(await reasonOf(mine)).toBeNull()
    expect(await reasonOf(theirs)).toBe(CLOSED_BY_DEVICE_LIMIT)
  })

  it('borrar al miembro borra sus cierres', async () => {
    const auth = authWith({ MEMBERS_FREE_SESSIONS: '1' })
    const member = await newMember(auth)
    const [pc] = await signInTimes(auth, member.id, 2)
    const { test } = await auth.$context
    expect(await reasonOf(pc!.token)).toBe(CLOSED_BY_DEVICE_LIMIT)

    await test.deleteUser(member.id)

    expect(await reasonOf(pc!.token)).toBeNull()
  })
})

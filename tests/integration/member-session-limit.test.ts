import { randomUUID } from 'node:crypto'

import { asc, eq } from '@payloadcms/db-postgres/drizzle'
import { testUtils } from 'better-auth/plugins'
import type { Payload } from 'payload'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import { createMemberAuth } from '@/lib/members/auth'
import { memberEntitlement, memberSession } from '@/lib/members/schema'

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
})

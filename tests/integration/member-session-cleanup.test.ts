import { randomUUID } from 'node:crypto'

import { eq, inArray, sql } from '@payloadcms/db-postgres/drizzle'
import { testUtils } from 'better-auth/plugins'
import type { Payload } from 'payload'
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'

import { BOARD_TEXTS } from '@/lib/legal-texts/board'
import { LEGAL_TEXTS } from '@/lib/legal-texts/content'
import {
  createMemberAuth,
  SESSION_EXPIRES_IN_SECONDS,
  settleMemberBackgroundTasks,
} from '@/lib/members/auth'
import {
  CLOSED_BY_DEVICE_LIMIT,
  CLOSED_SESSION_KEEP_MS,
  hashSessionToken,
} from '@/lib/members/closed-sessions'
import {
  handleProgressGet,
  handleProgressPost,
  type ProgressDeps,
} from '@/lib/members/progress-http'
import {
  member,
  memberClosedSession,
  memberEntitlement,
  memberRateLimit,
  memberSession,
} from '@/lib/members/schema'

import { startPayload } from './payload'

const captureException = vi.hoisted(() => vi.fn())
vi.mock('@sentry/nextjs', async (original) => ({
  ...(await original<typeof import('@sentry/nextjs')>()),
  captureException,
}))

// Lo vencido se borra para todas las cuentas tras responder a una sincronización, como mucho una
// vez por hora: las sesiones, al pasar su caducidad; los cierres apuntados por el límite de
// dispositivos, a los 30 días. Cada prueba empieza más de una hora después de la anterior, así
// que su primera sincronización siempre limpia.
const ORIGIN = 'http://localhost:3000'
const ENV = {
  BETTER_AUTH_SECRET: 'secreto-de-pruebas-de-integracion-de-miembros-0123456789',
  BETTER_AUTH_URL: ORIGIN,
}
const HOUR = 60 * 60_000
const DAY = 24 * HOUR

let payload: Payload
let auth: ReturnType<typeof newAuth>
let start = Date.now()
const created: string[] = []

const newAuth = () => createMemberAuth(payload.db.drizzle, { env: ENV, plugins: [testUtils()] })

async function newMember(premium = false) {
  const { test } = await auth.$context
  const id = randomUUID()
  await test.saveUser(
    test.createUser({ id, email: `sesion-${id}@torrentearcano.test`, name: 'Aventurera' }),
  )
  created.push(id)
  if (premium) {
    await payload.db.drizzle
      .insert(memberEntitlement)
      .values({ memberId: id, source: 'manual', plan: 'beta', status: 'active' })
  }
  return id
}

/** Una sesión que caduca en ese momento. */
async function session(userId: string, expiresAt: number) {
  const id = randomUUID()
  await payload.db.drizzle
    .insert(memberSession)
    .values({ id, token: randomUUID(), userId, expiresAt: new Date(expiresAt) })
  return id
}

/** Un cierre que el límite de dispositivos apuntó en ese momento. */
async function notice(memberId: string, closedAt: number) {
  const tokenHash = hashSessionToken(randomUUID())
  await payload.db.drizzle.insert(memberClosedSession).values({
    tokenHash,
    memberId,
    reason: CLOSED_BY_DEVICE_LIMIT,
    closedAt: new Date(closedAt),
  })
  return tokenHash
}

const sessionsOf = async (userId: string) =>
  (
    await payload.db.drizzle
      .select({ id: memberSession.id })
      .from(memberSession)
      .where(eq(memberSession.userId, userId))
  )
    .map((row) => row.id)
    .sort()

const noticesOf = async (memberId: string) =>
  (
    await payload.db.drizzle
      .select({ tokenHash: memberClosedSession.tokenHash })
      .from(memberClosedSession)
      .where(eq(memberClosedSession.memberId, memberId))
  )
    .map((row) => row.tokenHash)
    .sort()

/** Quien sincroniza: su sesión llega hasta después de todas las pruebas. */
async function visitor() {
  const id = await newMember()
  const { test } = await auth.$context
  const headers = await test.getAuthHeaders({ userId: id })
  await payload.db.drizzle
    .update(memberSession)
    .set({ expiresAt: new Date(start + 400 * DAY) })
    .where(eq(memberSession.userId, id))
  headers.set('origin', ORIGIN)
  return headers
}

const depsAt = (now: number, extra: Partial<ProgressDeps> = {}): ProgressDeps => ({
  auth,
  db: payload.db.drizzle,
  now: () => now,
  env: ENV,
  ...extra,
})

async function read(headers: Headers, now: number, extra?: Partial<ProgressDeps>) {
  const response = await handleProgressGet(
    new Request(`${ORIGIN}/api/progress`, { headers }),
    depsAt(now, extra),
  )
  await settleMemberBackgroundTasks()
  return response
}

beforeAll(async () => {
  vi.stubEnv('MEMBERS_ENABLED', '1')
  payload = await startPayload()
  auth = newAuth()
})
beforeEach(() => {
  start += 2 * HOUR
  captureException.mockClear()
})
afterAll(async () => {
  await payload.db.drizzle.delete(member).where(inArray(member.id, created))
  await payload.db.drizzle.delete(memberRateLimit).where(
    inArray(
      memberRateLimit.key,
      created.map((id) => `progress:${id}`),
    ),
  )
  await payload.destroy()
  vi.unstubAllEnvs()
})

describe('la limpieza de las sesiones', () => {
  it.each([
    ['gratis', false],
    ['Premium', true],
  ])('una cuenta %s pierde las caducadas y conserva todas las vivas', async (_plan, premium) => {
    const owner = await newMember(premium)
    const headers = await visitor()
    await session(owner, start - 1)
    await session(owner, start - 60 * DAY)
    const live = [
      await session(owner, start),
      await session(owner, start + 1),
      await session(owner, start + DAY),
      await session(owner, start + 30 * DAY),
    ]

    expect((await read(headers, start)).status).toBe(200)

    expect(await sessionsOf(owner)).toEqual(live.sort())
  })

  it('una sesión que se usó ayer sigue valiendo para entrar después de la limpieza', async () => {
    const owner = await newMember()
    const { test } = await auth.$context
    const mine = await test.getAuthHeaders({ userId: owner })
    await session(owner, start - 1)

    await read(await visitor(), start)

    expect((await auth.api.getSession({ headers: mine }))?.user.id).toBe(owner)
    expect(await sessionsOf(owner)).toHaveLength(1)
  })

  it('guardar progreso también limpia', async () => {
    const owner = await newMember()
    const headers = await visitor()
    headers.set('content-type', 'application/json')
    await session(owner, start - 1)

    const response = await handleProgressPost(
      new Request(`${ORIGIN}/api/progress`, {
        method: 'POST',
        headers,
        body: JSON.stringify({ entries: [] }),
      }),
      depsAt(start),
    )
    await settleMemberBackgroundTasks()

    expect(response.status).toBe(200)
    expect(await sessionsOf(owner)).toEqual([])
  })

  it('como mucho una vez por hora', async () => {
    const owner = await newMember()
    const headers = await visitor()
    await read(headers, start)
    const expired = await session(owner, start - 1)

    await read(headers, start + HOUR - 1)
    expect(await sessionsOf(owner)).toEqual([expired])

    // La siguiente prueba empieza dos horas después de esta: ya le toca limpiar.
    await read(headers, start + HOUR)
    expect(await sessionsOf(owner)).toEqual([])
  })

  it('la que otra petición tiene bloqueada se salta, sin esperar por ella', async () => {
    const owner = await newMember()
    const headers = await visitor()
    const busy = await session(owner, start - 1)
    await session(owner, start - 2)

    await payload.db.drizzle.transaction(async (tx) => {
      await tx.select().from(memberSession).where(eq(memberSession.id, busy)).for('no key update')
      expect((await read(headers, start)).status).toBe(200)
    })

    expect(await sessionsOf(owner)).toEqual([busy])
  })

  it('si falla, la respuesta es la misma, se apunta y los avisos se limpian igual', async () => {
    const owner = await newMember()
    const headers = await visitor()
    const expired = await session(owner, start - 1)
    await notice(owner, start - CLOSED_SESSION_KEEP_MS - 1)
    const failure = new Error('sin base')
    const broken = new Proxy(payload.db.drizzle, {
      get(target, key) {
        if (key === 'delete') {
          return (table: typeof memberSession) => {
            if (table === memberSession) throw failure
            return target.delete(table)
          }
        }
        const value = Reflect.get(target, key) as unknown
        return typeof value === 'function' ? (value as () => unknown).bind(target) : value
      },
    })

    expect((await read(headers, start, { db: broken })).status).toBe(200)

    expect(captureException).toHaveBeenCalledWith(failure, {
      tags: { operation: 'sessions-sweep' },
    })
    expect(await sessionsOf(owner)).toEqual([expired])
    expect(await noticesOf(owner)).toEqual([])
  })
})

describe('la limpieza de los avisos de sesión cerrada', () => {
  it('se va el de más de 30 días y se queda el que aún puede leer su navegador', async () => {
    const owner = await newMember()
    const headers = await visitor()
    await notice(owner, start - CLOSED_SESSION_KEEP_MS - 1)
    const kept = [
      await notice(owner, start - CLOSED_SESSION_KEEP_MS),
      await notice(owner, start - DAY),
    ]

    await read(headers, start)

    expect(await noticesOf(owner)).toEqual(kept.sort())
  })
})

describe('el plazo', () => {
  it('es el que dice la política de privacidad', async () => {
    const days = SESSION_EXPIRES_IN_SECONDS / (24 * 60 * 60)
    expect(CLOSED_SESSION_KEEP_MS).toBe(SESSION_EXPIRES_IN_SECONDS * 1000)
    for (const texts of [LEGAL_TEXTS, BOARD_TEXTS]) {
      expect(JSON.stringify(texts)).toContain(
        `["Sesiones","Hasta que cierras sesión o caducan (${days} días desde tu último uso)"]`,
      )
    }

    const owner = await newMember()
    const { test } = await auth.$context
    await test.getAuthHeaders({ userId: owner })
    const [row] = await payload.db.drizzle
      .select({ life: sql<string>`extract(epoch from ${memberSession.expiresAt} - now())` })
      .from(memberSession)
      .where(eq(memberSession.userId, owner))
    expect(Math.round(Number(row?.life) / (24 * 60 * 60))).toBe(days)
  })
})

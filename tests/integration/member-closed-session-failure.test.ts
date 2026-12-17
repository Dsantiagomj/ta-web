import { randomUUID } from 'node:crypto'

import { eq, sql } from '@payloadcms/db-postgres/drizzle'
import type { Payload } from 'payload'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'

import { member, memberSession } from '@/lib/members/schema'

import { startPayload } from './payload'

// LOCK-4 (S21): apuntar el motivo de un cierre es solo para el aviso de /entrar. Si falla, el
// límite de dispositivos se aplica igual y el error va a Sentry. Archivo aparte: el mock de
// closed-sessions no debe tocar las demás pruebas.
const { captureException } = vi.hoisted(() => ({ captureException: vi.fn() }))

vi.mock('@sentry/nextjs', async (original) => ({
  ...(await original<typeof import('@sentry/nextjs')>()),
  captureException,
}))

vi.mock('@/lib/members/closed-sessions', async (original) => ({
  ...(await original<typeof import('@/lib/members/closed-sessions')>()),
  // Un error de Postgres de verdad: deja abortada la transacción en la que corre, que es lo que
  // el savepoint tiene que contener para que el borrado del recorte se confirme.
  recordClosedSessions: vi.fn(async (db: { execute: (query: unknown) => Promise<unknown> }) => {
    await db.execute(sql`select 1 / 0`)
  }),
}))

const { trimFreeSessions } = await import('@/lib/members/session-limit')

let payload: Payload

beforeAll(async () => {
  payload = await startPayload()
})

afterAll(async () => {
  await payload.destroy()
})

describe('apuntar el cierre falla (LOCK-4)', () => {
  it('el recorte cierra igual las sesiones de más y el error llega a Sentry', async () => {
    const db = payload.db.drizzle
    const id = randomUUID()
    await db.insert(member).values({
      id,
      email: `cierre-${id}@torrentearcano.test`,
      name: 'Miembro',
      emailVerified: true,
    })
    const now = new Date()
    const later = new Date(now.getTime() + 24 * 60 * 60 * 1000)
    const [old, current] = [`o-${randomUUID()}`, `c-${randomUUID()}`]
    for (const [sessionId, ago] of [
      [old, 2000],
      [current, 1000],
    ] as const) {
      const createdAt = new Date(now.getTime() - ago)
      await db.insert(memberSession).values({
        id: sessionId,
        userId: id,
        token: `token-${randomUUID()}`,
        createdAt,
        updatedAt: createdAt,
        expiresAt: later,
      })
    }

    const closed = await trimFreeSessions(db, { memberId: id, currentId: current, limit: 1, now })

    expect(closed).toBe(1)
    const left = await db
      .select({ id: memberSession.id })
      .from(memberSession)
      .where(eq(memberSession.userId, id))
    expect(left).toEqual([{ id: current }])
    expect(captureException).toHaveBeenCalledWith(
      // Drizzle envuelve el error de Postgres: la división por cero va en `cause`.
      expect.objectContaining({
        cause: expect.objectContaining({ message: expect.stringContaining('division by zero') }),
      }),
      { tags: { operation: 'closed-session-record' } },
    )
  })
})

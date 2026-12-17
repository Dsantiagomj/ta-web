import { randomUUID } from 'node:crypto'

import { testUtils } from 'better-auth/plugins'
import type { Payload } from 'payload'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'

import { startPayload } from './payload'

// SESS-1 (S21): si la base falla al cerrar las sesiones de más, la entrada sigue y el error va
// a Sentry. Archivo aparte: el mock de session-limit no debe tocar las demás pruebas.
const { captureException } = vi.hoisted(() => ({ captureException: vi.fn() }))

vi.mock('@sentry/nextjs', async (original) => ({
  ...(await original<typeof import('@sentry/nextjs')>()),
  captureException,
}))

vi.mock('@/lib/members/session-limit', async (original) => ({
  ...(await original<typeof import('@/lib/members/session-limit')>()),
  trimFreeSessions: vi.fn(async () => {
    throw new Error('la base no responde')
  }),
}))

const { createMemberAuth } = await import('@/lib/members/auth')

const SECRET = 'secreto-de-pruebas-de-integracion-de-miembros-0123456789'

let payload: Payload

beforeAll(async () => {
  payload = await startPayload()
})

afterAll(async () => {
  await payload.destroy()
})

describe('límite de dispositivos cuando la base falla (SESS-1)', () => {
  it('la entrada sigue y el error llega a Sentry', async () => {
    const auth = createMemberAuth(payload.db.drizzle, {
      env: { BETTER_AUTH_SECRET: SECRET, BETTER_AUTH_URL: 'http://localhost:3000' },
      plugins: [testUtils()],
    })
    const { test } = await auth.$context
    const id = randomUUID()
    const member = await test.saveUser(
      test.createUser({ id, email: `fallo-${id}@torrentearcano.test`, name: 'Miembro' }),
    )

    const login = await test.login({ userId: member.id })

    expect(login.token).toBeTruthy()
    expect(captureException).toHaveBeenCalledWith(
      expect.objectContaining({ message: 'la base no responde' }),
      { tags: { operation: 'session-limit-trim' } },
    )
  })
})

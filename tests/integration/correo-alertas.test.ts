import { createHmac, randomUUID } from 'node:crypto'

import { sql } from '@payloadcms/db-postgres'
import type { Payload } from 'payload'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'

import { POST } from '@/app/(frontend)/api/correo/webhook/route'
import { countResendSend, incrementIn, quotaKeys } from '@/lib/members/email-quota'

import { startPayload } from './payload'

// OPS-4: el webhook de Resend por la ruta real y el contador de la cuota contra Postgres. Sentry
// va simulado: solo se mira lo que le llegaría.
const captureMessage = vi.hoisted(() => vi.fn())
vi.mock('@sentry/nextjs', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@sentry/nextjs')>()),
  captureMessage,
}))

const KEY = Buffer.from('clave-de-integracion-del-webhook-0123456789')
const SECRET = `whsec_${KEY.toString('base64')}`

let payload: Payload

beforeAll(async () => {
  payload = await startPayload()
})

afterAll(async () => {
  await payload.destroy()
})

beforeEach(() => {
  captureMessage.mockClear()
  vi.stubEnv('RESEND_WEBHOOK_SECRET', SECRET)
})

afterEach(() => {
  vi.unstubAllEnvs()
})

function signedRequest(payloadBody: unknown, id = `msg_${randomUUID()}`, secret = KEY) {
  const body = JSON.stringify(payloadBody)
  const timestamp = String(Math.floor(Date.now() / 1000))
  const signature = createHmac('sha256', secret)
    .update(`${id}.${timestamp}.${body}`)
    .digest('base64')
  return new Request('http://localhost:3000/api/correo/webhook', {
    method: 'POST',
    headers: { 'svix-id': id, 'svix-timestamp': timestamp, 'svix-signature': `v1,${signature}` },
    body,
  })
}

const bounce = {
  type: 'email.bounced',
  data: {
    to: ['persona@example.org'],
    tags: [{ name: 'kind', value: 'reset' }],
    bounce: { type: 'Permanent', subType: 'General', message: 'persona@example.org no existe' },
  },
}

describe('POST /api/correo/webhook', () => {
  it('un rebote firmado responde 200, no se guarda y manda un aviso a Sentry sin la dirección', async () => {
    const response = await POST(signedRequest(bounce))
    expect(response.status).toBe(200)
    expect(response.headers.get('cache-control')).toBe('private, no-store')
    expect(captureMessage).toHaveBeenCalledOnce()
    const [message, options] = captureMessage.mock.calls[0]
    expect(options.tags).toMatchObject({
      'correo.domain': 'example.org',
      'correo.bounce': 'Permanent',
      'correo.kind': 'reset',
    })
    expect(JSON.stringify([message, options])).not.toContain('persona')
  })

  it('el mismo svix-id entregado otra vez no avisa de nuevo', async () => {
    const id = `msg_${randomUUID()}`
    expect((await POST(signedRequest(bounce, id))).status).toBe(200)
    expect((await POST(signedRequest(bounce, id))).status).toBe(200)
    expect(captureMessage).toHaveBeenCalledOnce()
  })

  it('una firma mala da 401 y no avisa', async () => {
    const response = await POST(signedRequest(bounce, undefined, Buffer.from('otra-clave')))
    expect(response.status).toBe(401)
    expect(captureMessage).not.toHaveBeenCalled()
  })

  it('sin RESEND_WEBHOOK_SECRET el endpoint está apagado: 404', async () => {
    vi.stubEnv('RESEND_WEBHOOK_SECRET', '')
    const response = await POST(signedRequest(bounce))
    expect(response.status).toBe(404)
    expect(captureMessage).not.toHaveBeenCalled()
  })
})

describe('el contador de la cuota', () => {
  async function rows() {
    const result = await payload.db.drizzle.execute(
      sql`SELECT key, count, last_request FROM member_rate_limit WHERE key LIKE 'email-quota:%' ORDER BY key`,
    )
    return result.rows as { key: string; count: number; last_request: string }[]
  }

  it('persiste entre llamadas, con el fin del periodo como last_request, y avisa al llegar al 70 %', async () => {
    await payload.db.drizzle.execute(
      sql`DELETE FROM member_rate_limit WHERE key LIKE 'email-quota:%'`,
    )
    const now = Date.now()
    const keys = quotaKeys(now)
    // Hay 69 envíos hoy: el siguiente cruza el 70 %.
    await payload.db.drizzle.execute(
      sql`INSERT INTO member_rate_limit (id, key, count, last_request) VALUES (${randomUUID()}, ${keys.day.key}, 68, ${keys.day.expiresAt})`,
    )
    const increment = incrementIn(payload.db.drizzle)
    await countResendSend({ increment, now: () => now })
    expect(captureMessage).not.toHaveBeenCalled() // 69
    await countResendSend({ increment, now: () => now }) // 70, otra llamada: la cuenta sigue ahí
    expect(captureMessage).toHaveBeenCalledOnce()
    expect(captureMessage.mock.calls[0][1].tags).toMatchObject({
      'correo.quota': 'day',
      'correo.quota.level': 'warning',
    })
    const found = Object.fromEntries((await rows()).map((row) => [row.key, row]))
    expect(found[keys.day.key].count).toBe(70)
    expect(found[keys.month.key].count).toBe(2)
    expect(Number(found[keys.day.key].last_request)).toBe(keys.day.expiresAt)
  })

  it('la limpieza de Better Auth (last_request < ahora - ventana) no toca estas filas mientras dura el periodo', async () => {
    const keys = quotaKeys(Date.now())
    const result = await payload.db.drizzle.execute(
      sql`SELECT count(*)::int AS n FROM member_rate_limit WHERE key LIKE 'email-quota:%' AND last_request < ${Date.now() - 3600_000}`,
    )
    expect((result.rows[0] as { n: number }).n).toBe(0)
    expect(keys.day.expiresAt).toBeGreaterThan(Date.now())
  })
})

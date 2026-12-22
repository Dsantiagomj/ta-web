import { createHmac } from 'node:crypto'

import { describe, expect, it, vi } from 'vitest'

import {
  alertFromEvent,
  handleCorreoWebhook,
  verifyWebhookSignature,
} from '@/lib/members/email-webhook'

// OPS-4: el webhook de Resend (rebotes y quejas). Firma al estilo Svix; a Sentry nunca llega una
// dirección de correo, solo el dominio del destinatario.
const SECRET_BYTES = Buffer.from('secreto-de-prueba-del-webhook-0123456789')
const SECRET = `whsec_${SECRET_BYTES.toString('base64')}`
const NOW = 1_800_000_000_000

function sign(id: string, timestamp: string, body: string, secretBytes = SECRET_BYTES) {
  return `v1,${createHmac('sha256', secretBytes).update(`${id}.${timestamp}.${body}`).digest('base64')}`
}

const bounce = {
  type: 'email.bounced',
  created_at: '2026-12-11T10:00:00.000Z',
  data: {
    email_id: 'e1',
    to: ['ana.perez@gmail.com'],
    subject: 'Confirma tu correo',
    tags: { kind: 'verification' },
    bounce: {
      type: 'Permanent',
      subType: 'General',
      message: 'smtp; 550 ana.perez@gmail.com no existe',
    },
  },
}

function request(body: string, headers: Record<string, string>) {
  return new Request('https://torrentearcano.com/api/correo/webhook', {
    method: 'POST',
    headers,
    body,
  })
}

function signed(payload: unknown, id = 'msg_1', timestampMs = NOW) {
  const body = JSON.stringify(payload)
  const timestamp = String(Math.floor(timestampMs / 1000))
  return request(body, {
    'svix-id': id,
    'svix-timestamp': timestamp,
    'svix-signature': sign(id, timestamp, body),
  })
}

describe('verifyWebhookSignature', () => {
  const body = '{"a":1}'
  const timestamp = String(Math.floor(NOW / 1000))
  const base = { secret: SECRET, id: 'msg_1', timestamp, body, now: NOW }

  it('acepta una firma válida', () => {
    expect(verifyWebhookSignature({ ...base, signature: sign('msg_1', timestamp, body) })).toBe(
      true,
    )
  })

  it('rechaza otro secreto', () => {
    const other = sign('msg_1', timestamp, body, Buffer.from('otro-secreto'))
    expect(verifyWebhookSignature({ ...base, signature: other })).toBe(false)
  })

  it('rechaza un cuerpo alterado', () => {
    const signature = sign('msg_1', timestamp, body)
    expect(verifyWebhookSignature({ ...base, body: '{"a":2}', signature })).toBe(false)
  })

  it('rechaza una marca de tiempo de hace más de 5 minutos o de más de 5 minutos en el futuro', () => {
    for (const offset of [-301_000, 301_000]) {
      const old = String(Math.floor((NOW + offset) / 1000))
      expect(
        verifyWebhookSignature({ ...base, timestamp: old, signature: sign('msg_1', old, body) }),
      ).toBe(false)
    }
  })

  it('con varias firmas basta que una sea la buena', () => {
    const signature = `v1,aW52YWxpZGE= ${sign('msg_1', timestamp, body)} v2,xxxx`
    expect(verifyWebhookSignature({ ...base, signature })).toBe(true)
  })

  it('rechaza una firma ausente, mal formada o un secreto sin el prefijo whsec_', () => {
    expect(verifyWebhookSignature({ ...base, signature: '' })).toBe(false)
    expect(verifyWebhookSignature({ ...base, signature: 'v1,' })).toBe(false)
    expect(verifyWebhookSignature({ ...base, timestamp: 'abc', signature: 'v1,x' })).toBe(false)
    expect(
      verifyWebhookSignature({
        ...base,
        secret: 'sin-prefijo',
        signature: sign('msg_1', timestamp, body),
      }),
    ).toBe(false)
  })
})

describe('alertFromEvent', () => {
  it('un rebote lleva el tipo, el dominio y el tipo de correo, sin la dirección', () => {
    const alert = alertFromEvent(bounce)
    expect(alert).toBeDefined()
    expect(alert?.tags).toMatchObject({
      'correo.event': 'email.bounced',
      'correo.bounce': 'Permanent',
      'correo.domain': 'gmail.com',
      'correo.kind': 'verification',
    })
    expect(JSON.stringify(alert)).not.toMatch(/ana\.perez|@/)
  })

  it('los correos de código también dicen su tipo', () => {
    for (const kind of ['export-code', 'delete-code']) {
      const event = { ...bounce, data: { ...bounce.data, tags: { kind } } }
      expect(alertFromEvent(event)?.tags['correo.kind']).toBe(kind)
    }
  })

  it('una queja se avisa; otros eventos se ignoran', () => {
    expect(alertFromEvent({ type: 'email.complained', data: { to: ['b@yahoo.com'] } })?.level).toBe(
      'error',
    )
    expect(
      alertFromEvent({ type: 'email.delivered', data: { to: ['b@yahoo.com'] } }),
    ).toBeUndefined()
    expect(alertFromEvent(null)).toBeUndefined()
  })

  it('sin destinatario válido el dominio es «desconocido»', () => {
    expect(alertFromEvent({ type: 'email.bounced', data: {} })?.tags['correo.domain']).toBe(
      'desconocido',
    )
  })
})

describe('handleCorreoWebhook', () => {
  const env = { RESEND_WEBHOOK_SECRET: SECRET }

  function deps(claim = true) {
    return { env, now: () => NOW, alert: vi.fn(), claim: vi.fn(async () => claim) }
  }

  it('404 con el secreto sin definir', async () => {
    const d = deps()
    const response = await handleCorreoWebhook(signed(bounce), { ...d, env: {} })
    expect(response.status).toBe(404)
    expect(response.headers.get('cache-control')).toBe('private, no-store')
    expect(d.alert).not.toHaveBeenCalled()
  })

  it('413 sin leer el cuerpo cuando anuncia más de 256 KB', async () => {
    const d = deps()
    const response = await handleCorreoWebhook(
      request(JSON.stringify(bounce), { 'content-length': String(256 * 1024 + 1) }),
      d,
    )
    expect(response.status).toBe(413)
    expect(d.alert).not.toHaveBeenCalled()
  })

  it('413 sin Content-Length o con uno raro: cuenta los bytes al leer y deja de leer', async () => {
    const chunk = new Uint8Array(64 * 1024).fill(32)
    for (const headers of [{}, { 'content-length': 'abc' }]) {
      let pulled = 0
      const body = new ReadableStream<Uint8Array>({
        pull(controller) {
          pulled++
          controller.enqueue(chunk)
          if (pulled === 64) controller.close()
        },
      })
      const d = deps()
      const response = await handleCorreoWebhook(
        new Request('https://torrentearcano.com/api/correo/webhook', {
          method: 'POST',
          headers,
          body,
          duplex: 'half',
        } as RequestInit),
        d,
      )
      expect(response.status).toBe(413)
      expect(pulled).toBeLessThan(64)
      expect(d.alert).not.toHaveBeenCalled()
    }
  })

  it('401 con una firma mala', async () => {
    const d = deps()
    const response = await handleCorreoWebhook(
      request(JSON.stringify(bounce), {
        'svix-id': 'm',
        'svix-timestamp': String(NOW / 1000),
        'svix-signature': 'v1,AAAA',
      }),
      d,
    )
    expect(response.status).toBe(401)
    expect(d.alert).not.toHaveBeenCalled()
  })

  it('200 y una alerta por un rebote firmado, sin la dirección', async () => {
    const d = deps()
    const response = await handleCorreoWebhook(signed(bounce), d)
    expect(response.status).toBe(200)
    expect(d.alert).toHaveBeenCalledOnce()
    expect(JSON.stringify(d.alert.mock.calls[0])).not.toMatch(/ana\.perez/)
  })

  it('la misma entrega (svix-id) no alerta dos veces', async () => {
    const d = deps(false)
    const response = await handleCorreoWebhook(signed(bounce), d)
    expect(response.status).toBe(200)
    expect(d.alert).not.toHaveBeenCalled()
  })

  it('un evento firmado que no es de rebote responde 200 sin alertar ni tocar la base', async () => {
    const d = deps()
    const response = await handleCorreoWebhook(signed({ type: 'email.delivered', data: {} }), d)
    expect(response.status).toBe(200)
    expect(d.alert).not.toHaveBeenCalled()
    expect(d.claim).not.toHaveBeenCalled()
  })

  it('un cuerpo que no es JSON firmado responde 400', async () => {
    const body = 'no es json'
    const timestamp = String(NOW / 1000)
    const response = await handleCorreoWebhook(
      request(body, {
        'svix-id': 'm',
        'svix-timestamp': timestamp,
        'svix-signature': sign('m', timestamp, body),
      }),
      deps(),
    )
    expect(response.status).toBe(400)
  })
})

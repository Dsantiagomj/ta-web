import { createHmac } from 'node:crypto'

import { describe, expect, it, vi } from 'vitest'

import { createPolarAdapter } from '@/lib/billing/polar'

const KEY = Buffer.from('clave-de-prueba-polar')
const SECRET = `whsec_${KEY.toString('base64')}`
const NOW = new Date('2026-12-10T12:00:00Z')
const ts = (offsetSeconds = 0) => String(Math.floor(NOW.getTime() / 1000) + offsetSeconds)

function sign(id: string, timestamp: string, body: string, key: Buffer = KEY): string {
  return `v1,${createHmac('sha256', key).update(`${id}.${timestamp}.${body}`).digest('base64')}`
}

function adapter(fetchImpl: typeof fetch = vi.fn() as unknown as typeof fetch) {
  return createPolarAdapter({
    accessToken: 'polar_token',
    webhookSecret: SECRET,
    server: 'sandbox',
    fetch: fetchImpl,
  })
}

function headers(id: string, timestamp: string, signature: string) {
  return new Headers({
    'webhook-id': id,
    'webhook-timestamp': timestamp,
    'webhook-signature': signature,
  })
}

describe('polar verifyWebhook', () => {
  const body = '{"type":"subscription.active","data":{}}'

  it('acepta una firma válida', () => {
    const t = ts()
    const result = adapter().verifyWebhook({
      headers: headers('evt_1', t, sign('evt_1', t, body)),
      body,
      now: NOW,
    })
    expect(result).toEqual({ ok: true, eventId: 'evt_1' })
  })

  it('acepta el esquema antiguo, con la clave en UTF-8 del secreto entero', () => {
    const t = ts()
    const result = adapter().verifyWebhook({
      headers: headers('evt_1', t, sign('evt_1', t, body, Buffer.from(SECRET, 'utf8'))),
      body,
      now: NOW,
    })
    expect(result.ok).toBe(true)
  })

  it('acepta una lista de firmas si una vale', () => {
    const t = ts()
    const list = `v1,AAAA ${sign('evt_1', t, body)}`
    expect(adapter().verifyWebhook({ headers: headers('evt_1', t, list), body, now: NOW }).ok).toBe(
      true,
    )
  })

  it('acepta si solo vale la segunda firma de la lista', () => {
    const t = ts()
    const list = `${sign('evt_1', t, body, Buffer.from('otra'))} ${sign('evt_1', t, body)}`
    expect(adapter().verifyWebhook({ headers: headers('evt_1', t, list), body, now: NOW }).ok).toBe(
      true,
    )
  })

  it('rechaza un prefijo de versión distinto de v1', () => {
    const t = ts()
    const bad = sign('evt_1', t, body).replace('v1,', 'v1a,')
    expect(adapter().verifyWebhook({ headers: headers('evt_1', t, bad), body, now: NOW })).toEqual({
      ok: false,
      reason: 'bad_signature',
    })
  })

  it('el secreto con y sin whsec_ se comporta como cada esquema manda', () => {
    const t = ts()
    const make = (webhookSecret: string) =>
      createPolarAdapter({
        accessToken: 'x',
        webhookSecret,
        server: 'sandbox',
        fetch: vi.fn() as unknown as typeof fetch,
      })
    const decoded = headers('evt_1', t, sign('evt_1', t, body, KEY))
    const raw = KEY.toString('base64')
    // Con whsec_ la clave es el base64 decodificado.
    expect(make(`whsec_${raw}`).verifyWebhook({ headers: decoded, body, now: NOW }).ok).toBe(true)
    // Sin whsec_ la clave es el texto entero: la firma hecha con la clave decodificada no vale.
    expect(make(raw).verifyWebhook({ headers: decoded, body, now: NOW }).ok).toBe(false)
    const asText = headers('evt_1', t, sign('evt_1', t, body, Buffer.from(raw, 'utf8')))
    expect(make(raw).verifyWebhook({ headers: asText, body, now: NOW }).ok).toBe(true)
  })

  it('rechaza una firma equivocada', () => {
    const t = ts()
    const result = adapter().verifyWebhook({
      headers: headers('evt_1', t, sign('evt_1', t, body, Buffer.from('otra'))),
      body,
      now: NOW,
    })
    expect(result).toEqual({ ok: false, reason: 'bad_signature' })
  })

  it('rechaza un cuerpo alterado', () => {
    const t = ts()
    const result = adapter().verifyWebhook({
      headers: headers('evt_1', t, sign('evt_1', t, body)),
      body: body.replace('active', 'revoked'),
      now: NOW,
    })
    expect(result).toEqual({ ok: false, reason: 'bad_signature' })
  })

  it('rechaza una firma de otro id de evento', () => {
    const t = ts()
    const result = adapter().verifyWebhook({
      headers: headers('evt_2', t, sign('evt_1', t, body)),
      body,
      now: NOW,
    })
    expect(result.ok).toBe(false)
  })

  it('rechaza una marca de tiempo vieja o del futuro aunque la firma sea buena', () => {
    for (const offset of [-301, 301]) {
      const t = ts(offset)
      const result = adapter().verifyWebhook({
        headers: headers('evt_1', t, sign('evt_1', t, body)),
        body,
        now: NOW,
      })
      expect(result).toEqual({ ok: false, reason: 'stale_timestamp' })
    }
  })

  it('rechaza cabeceras ausentes o una marca de tiempo ilegible', () => {
    const t = ts()
    const good = sign('evt_1', t, body)
    for (const h of [
      new Headers(),
      new Headers({ 'webhook-id': 'evt_1', 'webhook-timestamp': t }),
      headers('', t, good),
    ]) {
      expect(adapter().verifyWebhook({ headers: h, body, now: NOW })).toEqual({
        ok: false,
        reason: 'missing_headers',
      })
    }
    expect(
      adapter().verifyWebhook({ headers: headers('evt_1', 'ayer', good), body, now: NOW }),
    ).toEqual({ ok: false, reason: 'stale_timestamp' })
  })
})

describe('polar parseEvent', () => {
  const sub = (type: string, extra: Record<string, unknown> = {}) =>
    JSON.stringify({
      type,
      data: {
        id: 'sub_1',
        status: 'active',
        current_period_end: '2027-01-10T00:00:00Z',
        customer: { id: 'cus_1', external_id: 'member-7' },
        ...extra,
      },
    })

  it.each([
    ['subscription.created', { status: 'active' }, 'active'],
    ['subscription.active', {}, 'active'],
    ['subscription.updated', { status: 'active' }, 'active'],
    ['subscription.updated', { status: 'past_due' }, 'past_due'],
    ['subscription.canceled', { status: 'active', cancel_at_period_end: true }, 'canceled'],
    ['subscription.past_due', { status: 'past_due' }, 'past_due'],
    ['subscription.revoked', { status: 'canceled' }, 'revoked'],
    ['subscription.uncanceled', { cancel_at_period_end: false }, 'active'],
    ['subscription.updated', { status: 'trialing' }, 'active'],
    ['subscription.updated', { status: 'trialing', cancel_at_period_end: true }, 'canceled'],
    ['subscription.updated', { status: 'unpaid' }, 'past_due'],
    ['subscription.updated', { status: 'canceled' }, 'canceled'],
  ])('%s → %s', (type, extra, status) => {
    expect(adapter().parseEvent(sub(type, extra), 'evt_9')).toEqual({
      kind: 'subscription',
      provider: 'polar',
      eventId: 'evt_9',
      status,
      subscriptionId: 'sub_1',
      customerRef: 'cus_1',
      memberId: 'member-7',
      currentPeriodEnd: new Date('2027-01-10T00:00:00Z'),
      occurredAt: null,
    })
  })

  it('subscription.canceled y subscription.revoked fijan su estado sin mirar status', () => {
    expect(
      adapter().parseEvent(sub('subscription.canceled', { status: 'zzz' }), 'e'),
    ).toMatchObject({
      status: 'canceled',
    })
    expect(adapter().parseEvent(sub('subscription.revoked', { status: 'zzz' }), 'e')).toMatchObject(
      {
        status: 'revoked',
      },
    )
  })

  it('lleva el instante del evento (timestamp) o null si falta o no se entiende', () => {
    const at = (timestamp: unknown) =>
      JSON.stringify({
        type: 'subscription.active',
        timestamp,
        data: {
          id: 'sub_1',
          status: 'active',
          current_period_end: '2027-01-10T00:00:00Z',
          customer: { id: 'c' },
        },
      })
    expect(adapter().parseEvent(at('2026-12-10T11:00:00Z'), 'e')).toMatchObject({
      occurredAt: new Date('2026-12-10T11:00:00Z'),
    })
    expect(adapter().parseEvent(at(undefined), 'e')).toMatchObject({ occurredAt: null })
    expect(adapter().parseEvent(at('garbage'), 'e')).toMatchObject({ occurredAt: null })
  })

  it.each([
    ['garbage', 'subscription.updated'],
    [undefined, 'subscription.updated'],
    [12345, 'subscription.updated'],
    ['garbage', 'subscription.active'],
    ['garbage', 'subscription.canceled'],
    ['garbage', 'subscription.past_due'],
  ])('un fin de periodo %j en %s no concede acceso: se ignora como malformed', (end, type) => {
    const body = JSON.stringify({
      type,
      data: { id: 's', status: 'active', current_period_end: end, customer: { id: 'c' } },
    })
    expect(adapter().parseEvent(body, 'e')).toEqual({
      kind: 'ignored',
      eventId: 'e',
      reason: 'malformed',
    })
  })

  it('subscription.revoked sin fin de periodo se acepta con null', () => {
    const body = JSON.stringify({
      type: 'subscription.revoked',
      data: { id: 's', status: 'canceled', customer: { id: 'c' } },
    })
    expect(adapter().parseEvent(body, 'e')).toMatchObject({
      status: 'revoked',
      currentPeriodEnd: null,
    })
  })

  it('un reembolso total de un pedido de suscripción revoca', () => {
    const body = JSON.stringify({
      type: 'order.refunded',
      data: {
        status: 'refunded',
        subscription_id: 'sub_1',
        customer: { id: 'cus_1', external_id: 'member-7' },
      },
    })
    expect(adapter().parseEvent(body, 'evt_9')).toMatchObject({
      kind: 'subscription',
      status: 'revoked',
      subscriptionId: 'sub_1',
      currentPeriodEnd: null,
    })
  })

  it('un reembolso parcial o sin suscripción se ignora', () => {
    const partial = JSON.stringify({
      type: 'order.refunded',
      data: { status: 'partially_refunded', subscription_id: 'sub_1', customer: { id: 'c' } },
    })
    const noSub = JSON.stringify({
      type: 'order.refunded',
      data: { status: 'refunded', subscription_id: null, customer: { id: 'c' } },
    })
    expect(adapter().parseEvent(partial, 'e')).toMatchObject({ kind: 'ignored' })
    expect(adapter().parseEvent(noSub, 'e')).toMatchObject({ kind: 'ignored' })
  })

  it('un evento desconocido, un JSON roto o una suscripción sin id se ignoran sin lanzar', () => {
    expect(adapter().parseEvent('{"type":"customer.created","data":{}}', 'e')).toEqual({
      kind: 'ignored',
      eventId: 'e',
      reason: 'unknown_event',
    })
    expect(adapter().parseEvent('no es json', 'e')).toMatchObject({
      kind: 'ignored',
      reason: 'malformed',
    })
    expect(adapter().parseEvent('null', 'e')).toMatchObject({ kind: 'ignored' })
    expect(adapter().parseEvent('{"type":"subscription.active","data":{}}', 'e')).toMatchObject({
      kind: 'ignored',
      reason: 'malformed',
    })
  })

  it.each(['incomplete', 'incomplete_expired', undefined])(
    'un estado %j no concede ni quita nada',
    (status) => {
      expect(adapter().parseEvent(sub('subscription.updated', { status }), 'e')).toEqual({
        kind: 'ignored',
        eventId: 'e',
        reason: 'unsupported_status',
      })
    },
  )

  it('un evento de suscripción que aún no conocemos se ignora', () => {
    expect(adapter().parseEvent(sub('subscription.paused'), 'e')).toEqual({
      kind: 'ignored',
      eventId: 'e',
      reason: 'unknown_event',
    })
  })

  it('sin external_id, el miembro sale de los metadatos del pago', () => {
    const body = sub('subscription.active', {
      customer: { id: 'cus_1' },
      metadata: { memberId: 'member-9' },
    })
    expect(adapter().parseEvent(body, 'e')).toMatchObject({ memberId: 'member-9' })
  })

  it('sin miembro deja memberId en null en vez de lanzar', () => {
    const body = JSON.stringify({
      type: 'subscription.active',
      data: {
        id: 'sub_1',
        status: 'active',
        current_period_end: '2027-01-10T00:00:00Z',
        customer: { id: 'c' },
      },
    })
    expect(adapter().parseEvent(body, 'e')).toMatchObject({ memberId: null })
  })
})

describe('polar peticiones', () => {
  const json = (body: unknown, status = 200) =>
    new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } })

  it('createCheckout manda producto, miembro y retorno al sandbox', async () => {
    const fetchImpl = vi.fn(async () => json({ url: 'https://sandbox.polar.sh/c/1' }, 201))
    const result = await adapter(fetchImpl as unknown as typeof fetch).createCheckout({
      memberId: 'member-7',
      priceId: 'prod_1',
      successUrl: 'https://x.test/ok',
    })
    expect(result).toEqual({ url: 'https://sandbox.polar.sh/c/1' })
    const [url, init] = fetchImpl.mock.calls[0] as unknown as [string, RequestInit]
    expect(url).toBe('https://sandbox-api.polar.sh/v1/checkouts/')
    expect(init.method).toBe('POST')
    expect((init.headers as Record<string, string>).authorization).toBe('Bearer polar_token')
    expect(JSON.parse(init.body as string)).toEqual({
      products: ['prod_1'],
      success_url: 'https://x.test/ok',
      external_customer_id: 'member-7',
      metadata: { memberId: 'member-7' },
    })
  })

  it('createCheckout sin successUrl no manda success_url', async () => {
    const fetchImpl = vi.fn(async () => json({ url: 'https://sandbox.polar.sh/c/2' }, 201))
    await adapter(fetchImpl as unknown as typeof fetch).createCheckout({
      memberId: 'member-7',
      priceId: 'prod_1',
    })
    const [, init] = fetchImpl.mock.calls[0] as unknown as [string, RequestInit]
    expect(JSON.parse(init.body as string)).not.toHaveProperty('success_url')
  })

  it('portalUrl pide una sesión de cliente por el id del miembro', async () => {
    const fetchImpl = vi.fn(async () => json({ customer_portal_url: 'https://portal.test/p' }, 201))
    const result = await adapter(fetchImpl as unknown as typeof fetch).portalUrl({
      memberId: 'member-7',
      customerRef: null,
    })
    expect(result).toEqual({ url: 'https://portal.test/p' })
    const [url, init] = fetchImpl.mock.calls[0] as unknown as [string, RequestInit]
    expect(url).toBe('https://sandbox-api.polar.sh/v1/customer-sessions/')
    expect(JSON.parse(init.body as string)).toEqual({ external_customer_id: 'member-7' })
  })

  it('cancel programa el fin de la suscripción al acabar el periodo', async () => {
    const fetchImpl = vi.fn(async () => json({ id: 'sub_1' }))
    await adapter(fetchImpl as unknown as typeof fetch).cancel({ subscriptionId: 'sub/1' })
    const [url, init] = fetchImpl.mock.calls[0] as unknown as [string, RequestInit]
    expect(url).toBe('https://sandbox-api.polar.sh/v1/subscriptions/sub%2F1')
    expect(init.method).toBe('PATCH')
    expect(JSON.parse(init.body as string)).toEqual({ cancel_at_period_end: true })
  })

  it('una respuesta no 2xx lanza un error sin el cuerpo, el token ni el correo', async () => {
    const fetchImpl = vi.fn(async () => json({ detail: 'a@b.test polar_token' }, 422))
    const promise = adapter(fetchImpl as unknown as typeof fetch).createCheckout({
      memberId: 'm',
      priceId: 'p',
      successUrl: 'https://x.test/ok',
    })
    await expect(promise).rejects.toThrow(/polar.*422/i)
    await promise.catch((error: Error) => {
      expect(error.message).not.toContain('a@b.test')
      expect(error.message).not.toContain('polar_token')
    })
  })

  it('una respuesta 2xx sin la URL esperada también es un error', async () => {
    const fetchImpl = vi.fn(async () => json({}))
    await expect(
      adapter(fetchImpl as unknown as typeof fetch).createCheckout({
        memberId: 'm',
        priceId: 'p',
        successUrl: 'https://x.test/ok',
      }),
    ).rejects.toThrow(/polar/i)
  })
})

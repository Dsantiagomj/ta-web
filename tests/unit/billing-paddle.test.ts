import { createHmac } from 'node:crypto'

import { describe, expect, it, vi } from 'vitest'

import { createPaddleAdapter } from '@/lib/billing/paddle'

const SECRET = 'pdl_ntfset_secreto_de_prueba'
const NOW = new Date('2026-12-10T12:00:00Z')
const ts = (offsetSeconds = 0) => String(Math.floor(NOW.getTime() / 1000) + offsetSeconds)

function sign(timestamp: string, body: string, secret = SECRET): string {
  return createHmac('sha256', secret).update(`${timestamp}:${body}`).digest('hex')
}

function adapter(fetchImpl: typeof fetch = vi.fn() as unknown as typeof fetch) {
  return createPaddleAdapter({
    apiKey: 'paddle_key',
    webhookSecret: SECRET,
    environment: 'sandbox',
    fetch: fetchImpl,
  })
}

const withSignature = (value: string | null) =>
  new Headers(value === null ? {} : { 'paddle-signature': value })

describe('paddle verifyWebhook', () => {
  const body = '{"event_id":"evt_1","event_type":"subscription.activated"}'

  it('acepta una firma válida y devuelve el id del evento', () => {
    const t = ts()
    const result = adapter().verifyWebhook({
      headers: withSignature(`ts=${t};h1=${sign(t, body)}`),
      body,
      now: NOW,
    })
    expect(result).toEqual({ ok: true, eventId: 'evt_1' })
  })

  it('acepta varias h1 si una vale (rotación del secreto)', () => {
    const t = ts()
    const result = adapter().verifyWebhook({
      headers: withSignature(`ts=${t};h1=${'0'.repeat(64)};h1=${sign(t, body)}`),
      body,
      now: NOW,
    })
    expect(result.ok).toBe(true)
  })

  it('rechaza una firma equivocada, un cuerpo alterado o una h1 de otra longitud', () => {
    const t = ts()
    const cases: [string, string][] = [
      [`ts=${t};h1=${sign(t, body, 'otro')}`, body],
      [`ts=${t};h1=${sign(t, body)}`, body.replace('activated', 'canceled')],
      [`ts=${t};h1=abc`, body],
    ]
    for (const [header, text] of cases) {
      expect(
        adapter().verifyWebhook({ headers: withSignature(header), body: text, now: NOW }),
      ).toEqual({ ok: false, reason: 'bad_signature' })
    }
  })

  it('rechaza una marca de tiempo fuera de la tolerancia aunque la firma sea buena', () => {
    for (const offset of [-301, 301]) {
      const t = ts(offset)
      expect(
        adapter().verifyWebhook({
          headers: withSignature(`ts=${t};h1=${sign(t, body)}`),
          body,
          now: NOW,
        }),
      ).toEqual({ ok: false, reason: 'stale_timestamp' })
    }
  })

  it('tolera un desfase de reloj razonable y rechaza el futuro lejano', () => {
    const near = ts(-120)
    expect(
      adapter().verifyWebhook({
        headers: withSignature(`ts=${near};h1=${sign(near, body)}`),
        body,
        now: NOW,
      }).ok,
    ).toBe(true)
    const future = ts(600)
    expect(
      adapter().verifyWebhook({
        headers: withSignature(`ts=${future};h1=${sign(future, body)}`),
        body,
        now: NOW,
      }),
    ).toEqual({ ok: false, reason: 'stale_timestamp' })
  })

  it('rechaza una cabecera ausente o sin ts o sin h1', () => {
    const t = ts()
    for (const value of [null, '', `h1=${sign(t, body)}`, `ts=${t}`, 'basura']) {
      expect(adapter().verifyWebhook({ headers: withSignature(value), body, now: NOW })).toEqual({
        ok: false,
        reason: 'missing_headers',
      })
    }
  })
})

describe('paddle parseEvent', () => {
  const sub = (eventType: string, data: Record<string, unknown> = {}) =>
    JSON.stringify({
      event_id: 'evt_1',
      event_type: eventType,
      data: {
        id: 'sub_1',
        status: 'active',
        customer_id: 'ctm_1',
        custom_data: { memberId: 'member-7' },
        current_billing_period: { ends_at: '2027-01-10T00:00:00Z' },
        scheduled_change: null,
        ...data,
      },
    })

  it.each([
    ['subscription.created', { status: 'active' }, 'active'],
    ['subscription.activated', {}, 'active'],
    ['subscription.resumed', {}, 'active'],
    ['subscription.updated', { status: 'active' }, 'active'],
    ['subscription.updated', { status: 'past_due' }, 'past_due'],
    ['subscription.past_due', { status: 'past_due' }, 'past_due'],
    ['subscription.updated', { scheduled_change: { action: 'cancel' } }, 'canceled'],
    ['subscription.canceled', { status: 'canceled' }, 'revoked'],
    ['subscription.paused', { status: 'paused' }, 'revoked'],
    ['subscription.trialing', { status: 'trialing' }, 'active'],
  ])('%s → %s', (type, data, status) => {
    expect(adapter().parseEvent(sub(type, data), 'ignorado')).toEqual({
      kind: 'subscription',
      provider: 'paddle',
      eventId: 'evt_1',
      status,
      subscriptionId: 'sub_1',
      customerRef: 'ctm_1',
      memberId: 'member-7',
      currentPeriodEnd: new Date('2027-01-10T00:00:00Z'),
      occurredAt: null,
    })
  })

  it('lleva occurred_at, o null si falta o no se entiende', () => {
    const at = (occurred: unknown) =>
      sub('subscription.activated', {}).replace(
        '"event_type"',
        `"occurred_at":${JSON.stringify(occurred)},"event_type"`,
      )
    expect(adapter().parseEvent(at('2026-12-10T11:00:00Z'), null)).toMatchObject({
      occurredAt: new Date('2026-12-10T11:00:00Z'),
    })
    expect(adapter().parseEvent(at('garbage'), null)).toMatchObject({ occurredAt: null })
    expect(adapter().parseEvent(sub('subscription.activated'), null)).toMatchObject({
      occurredAt: null,
    })
  })

  it.each([
    ['subscription.activated', { current_billing_period: { ends_at: 'garbage' } }],
    ['subscription.activated', { current_billing_period: { ends_at: 123 } }],
    ['subscription.activated', { current_billing_period: null }],
    ['subscription.updated', { status: 'active', current_billing_period: undefined }],
    [
      'subscription.updated',
      { scheduled_change: { action: 'cancel' }, current_billing_period: null },
    ],
    ['subscription.past_due', { status: 'past_due', current_billing_period: null }],
  ])(
    '%s con fin de periodo inservible no concede acceso: se ignora como malformed',
    (type, data) => {
      expect(adapter().parseEvent(sub(type, data), null)).toEqual({
        kind: 'ignored',
        eventId: 'evt_1',
        reason: 'malformed',
      })
    },
  )

  it('el caso mínimo sin fecha de periodo se ignora', () => {
    expect(
      adapter().parseEvent('{"event_type":"subscription.activated","data":{"id":"s"}}', null),
    ).toMatchObject({ kind: 'ignored', reason: 'malformed' })
  })

  it('un estado revocado sin fecha de periodo se acepta con null', () => {
    expect(
      adapter().parseEvent(
        sub('subscription.canceled', { status: 'canceled', current_billing_period: null }),
        null,
      ),
    ).toMatchObject({ status: 'revoked', currentPeriodEnd: null })
  })

  it('un reembolso aprobado revoca la suscripción del ajuste', () => {
    const body = JSON.stringify({
      event_id: 'evt_2',
      event_type: 'adjustment.updated',
      data: {
        action: 'refund',
        status: 'approved',
        type: 'full',
        subscription_id: 'sub_1',
        customer_id: 'ctm_1',
      },
    })
    expect(adapter().parseEvent(body, null)).toMatchObject({
      kind: 'subscription',
      status: 'revoked',
      subscriptionId: 'sub_1',
      eventId: 'evt_2',
    })
  })

  it('un reembolso pendiente, parcial o un evento desconocido se ignoran', () => {
    const adj = (data: Record<string, unknown>) =>
      JSON.stringify({
        event_id: 'e',
        event_type: 'adjustment.updated',
        data: { action: 'refund', status: 'approved', type: 'full', subscription_id: 's', ...data },
      })
    expect(adapter().parseEvent(adj({ status: 'pending_approval' }), null)).toMatchObject({
      kind: 'ignored',
    })
    expect(adapter().parseEvent(adj({ type: 'partial' }), null)).toMatchObject({ kind: 'ignored' })
    expect(adapter().parseEvent('{"event_id":"e","event_type":"customer.created"}', null)).toEqual({
      kind: 'ignored',
      eventId: 'e',
      reason: 'unknown_event',
    })
  })

  it('un ajuste que no es un reembolso, o sin suscripción, no quita el acceso', () => {
    const adj = (data: Record<string, unknown>) =>
      JSON.stringify({
        event_id: 'e',
        event_type: 'adjustment.created',
        data: { action: 'refund', status: 'approved', type: 'full', subscription_id: 's', ...data },
      })
    for (const data of [{ action: 'credit' }, { subscription_id: null }]) {
      expect(adapter().parseEvent(adj(data), null)).toEqual({
        kind: 'ignored',
        eventId: 'e',
        reason: 'unknown_event',
      })
    }
  })

  it('un estado que aún no conocemos no concede ni quita nada', () => {
    expect(adapter().parseEvent(sub('subscription.updated', { status: 'inactive' }), null)).toEqual(
      { kind: 'ignored', eventId: 'evt_1', reason: 'unsupported_status' },
    )
  })

  it('sin event_id en el cuerpo usa el que ya comprobó verifyWebhook', () => {
    const body = sub('subscription.activated').replace('"event_id":"evt_1",', '')
    expect(adapter().parseEvent(body, 'evt_firma')).toMatchObject({ eventId: 'evt_firma' })
  })

  it('un JSON roto o una suscripción sin id se ignora sin lanzar', () => {
    expect(adapter().parseEvent('no es json', null)).toMatchObject({
      kind: 'ignored',
      reason: 'malformed',
    })
    expect(
      adapter().parseEvent('{"event_type":"subscription.activated","data":{}}', null),
    ).toMatchObject({
      kind: 'ignored',
      reason: 'malformed',
    })
  })
})

describe('paddle peticiones', () => {
  const json = (body: unknown, status = 200) =>
    new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } })

  // successUrl no viaja: la API de transacciones de Paddle no tiene campo de vuelta (types.ts).
  it('createCheckout crea una transacción con el precio y el miembro, sin successUrl', async () => {
    const fetchImpl = vi.fn(async () =>
      json({ data: { checkout: { url: 'https://pay.test/c/1' } } }, 201),
    )
    const result = await adapter(fetchImpl as unknown as typeof fetch).createCheckout({
      memberId: 'member-7',
      priceId: 'pri_1',
      successUrl: 'https://x.test/ok',
    })
    expect(result).toEqual({ url: 'https://pay.test/c/1' })
    const [url, init] = fetchImpl.mock.calls[0] as unknown as [string, RequestInit]
    expect(url).toBe('https://sandbox-api.paddle.com/transactions')
    expect((init.headers as Record<string, string>).authorization).toBe('Bearer paddle_key')
    const body = JSON.parse(init.body as string)
    expect(body).toEqual({
      items: [{ price_id: 'pri_1', quantity: 1 }],
      custom_data: { memberId: 'member-7' },
    })
    expect(JSON.stringify(body)).not.toContain('https://x.test/ok')
  })

  it('portalUrl necesita el cliente de Paddle y devuelve el enlace general', async () => {
    const fetchImpl = vi.fn(async () =>
      json({ data: { urls: { general: { overview: 'https://portal.test/o' } } } }, 201),
    )
    const a = adapter(fetchImpl as unknown as typeof fetch)
    await expect(a.portalUrl({ memberId: 'm', customerRef: null })).rejects.toThrow(/paddle/i)
    expect(fetchImpl).not.toHaveBeenCalled()
    expect(await a.portalUrl({ memberId: 'm', customerRef: 'ctm_1' })).toEqual({
      url: 'https://portal.test/o',
    })
    const [url] = fetchImpl.mock.calls[0] as unknown as [string]
    expect(url).toBe('https://sandbox-api.paddle.com/customers/ctm_1/portal-sessions')
  })

  it('cancel pide el fin en el siguiente periodo de cobro', async () => {
    const fetchImpl = vi.fn(async () => json({ data: {} }))
    await adapter(fetchImpl as unknown as typeof fetch).cancel({ subscriptionId: 'sub_1' })
    const [url, init] = fetchImpl.mock.calls[0] as unknown as [string, RequestInit]
    expect(url).toBe('https://sandbox-api.paddle.com/subscriptions/sub_1/cancel')
    expect(init.method).toBe('POST')
    expect(JSON.parse(init.body as string)).toEqual({ effective_from: 'next_billing_period' })
  })

  it('una respuesta 2xx sin la URL esperada, o que no es JSON, también es un error', async () => {
    for (const response of [json({ data: {} }), new Response('<html>')]) {
      const a = adapter(vi.fn(async () => response) as unknown as typeof fetch)
      await expect(a.createCheckout({ memberId: 'm', priceId: 'p' })).rejects.toThrow(
        'paddle no devolvió la URL esperada',
      )
    }
  })

  it('una respuesta no 2xx lanza un error sin el cuerpo ni la clave', async () => {
    const fetchImpl = vi.fn(async () => json({ error: 'a@b.test paddle_key' }, 400))
    const promise = adapter(fetchImpl as unknown as typeof fetch).cancel({ subscriptionId: 's' })
    await expect(promise).rejects.toThrow(/paddle.*400/i)
    await promise.catch((error: Error) => {
      expect(error.message).not.toContain('a@b.test')
      expect(error.message).not.toContain('paddle_key')
    })
  })
})

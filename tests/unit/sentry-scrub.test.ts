import type { ErrorEvent } from '@sentry/nextjs'
import { describe, expect, it } from 'vitest'

import { scrubSentryEvent } from '@/lib/monitoring/scrub'
import { sentryServerOptions } from '@/lib/monitoring/sentry'

const DSN = 'https://clave@o0.ingest.us.sentry.io/0'

function event(partial: Partial<ErrorEvent>): ErrorEvent {
  return { type: undefined, ...partial } as ErrorEvent
}

describe('scrubSentryEvent', () => {
  it('quita el usuario, las cookies y las cabeceras de sesión o autorización', () => {
    const scrubbed = scrubSentryEvent(
      event({
        user: { id: 'm_1', email: 'ana@example.com', ip_address: '1.2.3.4' },
        request: {
          url: 'https://torrentearcano.com/aprendizaje-escudero',
          cookies: { 'ta-session': 'secreto' },
          headers: {
            Cookie: 'ta-session=secreto',
            authorization: 'Bearer secreto',
            'Set-Cookie': 'ta-session=secreto',
            'user-agent': 'Mozilla/5.0',
          },
        },
      }),
    )

    expect(scrubbed.user).toBeUndefined()
    expect(scrubbed.request?.cookies).toBeUndefined()
    expect(scrubbed.request?.headers).toEqual({ 'user-agent': 'Mozilla/5.0' })
    expect(scrubbed.request?.url).toBe('https://torrentearcano.com/aprendizaje-escudero')
  })

  it.each([
    'https://torrentearcano.com/api/auth/sign-in/email',
    '/api/progress',
    '/api/progress?profile=1',
    '/api/progress/batch',
    'https://torrentearcano.com/api/billing/webhook',
  ])('quita el cuerpo de las rutas de miembros y pagos: %s', (url) => {
    const scrubbed = scrubSentryEvent(
      event({ request: { url, data: { email: 'ana@example.com', password: 'secreto' } } }),
    )

    expect(scrubbed.request?.data).toBeUndefined()
  })

  it('mantiene el cuerpo de otras rutas, sin correos', () => {
    const scrubbed = scrubSentryEvent(
      event({
        request: { url: '/api/panel-search', data: { q: 'escudero', who: 'ana@example.com' } },
      }),
    )

    expect(scrubbed.request?.data).toEqual({ q: 'escudero', who: '[correo]' })
  })

  it('cambia los correos del mensaje, las excepciones, las migas, los extras, las etiquetas y la URL', () => {
    const scrubbed = scrubSentryEvent(
      event({
        message: 'Falló el envío a ana.perez+ta@example.co',
        exception: {
          values: [{ type: 'Error', value: 'Usuario Ana@Example.com no verificado' }],
        },
        breadcrumbs: [{ message: 'login ana@example.com', data: { to: ['b@x.io'] } }],
        extra: { nested: { email: 'c@d.es', count: 3, ok: true } },
        tags: { member: 'e@f.com' },
        contexts: { member: { email: 'g@h.com' } },
        request: { url: '/cuenta?email=i@j.com', query_string: 'email=i@j.com' },
        transaction: 'GET /cuenta/k@l.com',
      }),
    )

    const text = JSON.stringify(scrubbed)
    expect(text).not.toMatch(/@(example|x|d|f|h|j|l)\./i)
    expect(scrubbed.message).toBe('Falló el envío a [correo]')
    expect(scrubbed.exception?.values?.[0]?.value).toBe('Usuario [correo] no verificado')
    expect(scrubbed.breadcrumbs?.[0]).toEqual({
      message: 'login [correo]',
      data: { to: ['[correo]'] },
    })
    expect(scrubbed.extra).toEqual({ nested: { email: '[correo]', count: 3, ok: true } })
    expect(scrubbed.request?.url).toBe('/cuenta?email=[correo]')
  })

  it('no toca las rutas de la pila: un paquete con @ y versión no es un correo', () => {
    const frame = {
      filename: '/app/node_modules/.pnpm/@sentry+core@11.8.0/node_modules/@sentry/core/x.js',
      function: 'run',
    }
    const scrubbed = scrubSentryEvent(
      event({
        exception: {
          values: [{ type: 'Error', value: 'falló', stacktrace: { frames: [frame] } }],
        },
      }),
    )

    expect(scrubbed.exception?.values?.[0]?.stacktrace?.frames?.[0]).toEqual(frame)
  })

  it('deja igual un evento sin datos personales', () => {
    const original = event({
      message: 'Fallo al leer la guía',
      request: { url: '/aprendizaje-escudero', headers: { 'user-agent': 'Mozilla/5.0' } },
      tags: { route: '/[slug]' },
    })

    expect(scrubSentryEvent(structuredClone(original))).toEqual(original)
  })
})

describe('sentryServerOptions con el filtro', () => {
  it('pasa cada evento por scrubSentryEvent antes de enviarlo', async () => {
    const options = sentryServerOptions({ SENTRY_DSN: DSN, RAILWAY_ENVIRONMENT_NAME: 'production' })
    const sent = await options?.beforeSend?.(
      event({ message: 'hola ana@example.com', user: { email: 'ana@example.com' } }),
      {},
    )

    expect(sent).toEqual(event({ message: 'hola [correo]' }))
  })
})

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
    // Ninguna cabecera sale: también llevan IP (x-forwarded-for, cf-connecting-ip) o el referer.
    expect(scrubbed.request?.headers).toBeUndefined()
    expect(scrubbed.request?.url).toBe('https://torrentearcano.com/aprendizaje-escudero')
  })

  it.each([
    'https://torrentearcano.com/api/auth/sign-in/email',
    '/api/progress',
    '/api/progress?profile=1',
    '/api/progress/batch',
    'https://torrentearcano.com/api/billing/webhook',
    'https://torrentearcano.com/api/correo/webhook',
    '/API/correo/webhook?x=1',
    '/api/comentarios',
    'https://torrentearcano.com/api/comentarios/7/reporte',
    '/api/cuenta/codigo',
    '/api/equipo',
    '/api/grupos/4',
    '/api/guardadas',
    '/api/intercambios',
    'https://torrentearcano.com/api/intercambios/9/mensajes?x=1',
    '/api/notas',
    '/api/personajes',
    '/api/planificador',
    '/api/tablero',
    '/api/tablero/12/mensajes',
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
      request: { url: '/aprendizaje-escudero', method: 'GET' },
      tags: { route: '/[slug]' },
    })

    expect(scrubSentryEvent(structuredClone(original))).toEqual(original)
  })
})

describe('scrubSentryEvent ante entradas raras', () => {
  it('quita las cabeceras de IP y el entorno de la petición', () => {
    const scrubbed = scrubSentryEvent(
      event({
        request: {
          url: '/x',
          headers: { 'x-forwarded-for': '1.2.3.4', 'cf-connecting-ip': '5.6.7.8' },
          env: { REMOTE_ADDR: '1.2.3.4' },
        },
      }),
    )

    expect(scrubbed.request?.headers).toBeUndefined()
    expect(scrubbed.request?.env).toBeUndefined()
  })

  it('quita los tokens de los enlaces de reinicio y de verificación', () => {
    const scrubbed = scrubSentryEvent(
      event({
        message: 'falló /api/auth/reset-password/AbC123xyz?callbackURL=%2Fr',
        request: { url: 'https://torrentearcano.com/api/auth/reset-password/AbC123xyz' },
        breadcrumbs: [{ message: 'GET /api/auth/verify-email?token=eyJhbGci.x.y&callbackURL=/' }],
      }),
    )

    expect(JSON.stringify(scrubbed)).not.toMatch(/AbC123xyz|eyJhbGci/)
    expect(scrubbed.request?.url).toBe('https://torrentearcano.com/api/auth/reset-password/[token]')
  })

  it('cambia los correos codificados en una URL (%40)', () => {
    const scrubbed = scrubSentryEvent(
      event({
        message: 'fetch failed https://x.io/y?email=ana%40example.com',
        request: {
          url: 'https://t.com/cuenta?email=ana%40example.com',
          query_string: [['email', 'ana%2540example.com']],
        },
      }),
    )

    expect(JSON.stringify(scrubbed)).not.toMatch(/example\.com/)
    expect(scrubbed.message).toBe('fetch failed https://x.io/y?email=[correo]')
  })

  it.each(['/API/auth/sign-in', '//api/auth/sign-in', '/api/%61uth/sign-in', '/api/progressive'])(
    'quita el cuerpo aunque la ruta llegue con otra forma: %s',
    (url) => {
      expect(
        scrubSentryEvent(event({ request: { url, data: { a: 1 } } })).request?.data,
      ).toBeUndefined()
    },
  )

  it.each(['/api/authors', '/api/billingx', '/api/correos', '/api/tableros'])(
    'mantiene el cuerpo de %s',
    (url) => {
      expect(scrubSentryEvent(event({ request: { url, data: { a: 1 } } })).request?.data).toEqual({
        a: 1,
      })
    },
  )

  it('no se queda colgado con textos largos sin @', () => {
    const start = performance.now()
    scrubSentryEvent(
      event({ message: 'a'.repeat(100_000), request: { url: '/x' + 'a'.repeat(16_000) } }),
    )
    // Antes tardaba unos 16 s; el margen evita fallos en una máquina de CI cargada.
    expect(performance.now() - start).toBeLessThan(1000)
  })

  it('no lanza ante un evento mal formado y no deja salir lo que no pudo limpiar', () => {
    const broken = event({
      message: { texto: 'ana@example.com' } as never,
      request: { url: { a: 1 } as never },
      exception: { values: [{ type: 'TypeError', value: 'ana@example.com' }] },
    })

    const scrubbed = scrubSentryEvent(broken)
    expect(JSON.stringify(scrubbed)).not.toContain('ana@example.com')
    expect(scrubbed.exception?.values?.[0]?.type).toBe('TypeError')
  })
})

describe('scrubSentryEvent sin fallar abierto', () => {
  it('si limpiar lanza, sale un evento mínimo con solo los tipos de las excepciones', () => {
    const extra = {}
    Object.defineProperty(extra, 'roto', {
      enumerable: true,
      get() {
        throw new Error('getter roto')
      },
    })
    const scrubbed = scrubSentryEvent(
      event({
        event_id: 'e1',
        message: 'hola ana@example.com',
        user: { email: 'ana@example.com' },
        extra,
        exception: { values: [{ type: 'TypeError', value: 'ana@example.com' }] },
      }),
    )

    expect(scrubbed).toEqual({
      type: undefined,
      event_id: 'e1',
      timestamp: undefined,
      level: undefined,
      platform: undefined,
      environment: undefined,
      release: undefined,
      message: '[evento sin limpiar]',
      exception: { values: [{ type: 'TypeError' }] },
    })
  })

  it('lo anidado más allá del límite se cambia por una marca, nunca sale sin limpiar', () => {
    let deep: Record<string, unknown> = { email: 'ana@example.com' }
    for (let i = 0; i < 12; i++) deep = { nivel: deep }

    const scrubbed = scrubSentryEvent(event({ extra: deep }))

    expect(JSON.stringify(scrubbed)).not.toContain('ana@example.com')
    expect(JSON.stringify(scrubbed)).toContain('[demasiado anidado]')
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

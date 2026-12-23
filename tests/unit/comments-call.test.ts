import { afterEach, expect, it, vi } from 'vitest'

import { call } from '@/components/game/comments/call'

// Al cerrar la pestaña el navegador corta las peticiones sin `keepalive`: el comentario se perdía
// sin avisar.
const fetched = vi.fn(async () => new Response(null, { status: 204 }))
vi.stubGlobal('fetch', fetched)
afterEach(() => fetched.mockClear())

it.each([
  ['publicar', '/api/comentarios', { method: 'POST', body: { guideId: 7, body: 'Un truco' } }],
  ['editar', '/api/comentarios/a', { method: 'PATCH', body: { body: 'Corregido' } }],
  ['borrar', '/api/comentarios/a', { method: 'DELETE' }],
  ['reportar', '/api/comentarios/a/reporte', { method: 'POST', body: { reason: 'spam' } }],
] as const)('%s sobrevive al cierre de la pestaña', async (_, url, write) => {
  await call(url, write)
  expect(fetched).toHaveBeenCalledExactlyOnceWith(
    url,
    expect.objectContaining({ method: write.method, keepalive: true }),
  )
})

it('leer el hilo no: sin página, nadie lo espera', async () => {
  await call('/api/comentarios?guide=7')
  expect(fetched).toHaveBeenCalledExactlyOnceWith(
    '/api/comentarios?guide=7',
    expect.objectContaining({ keepalive: false }),
  )
})

// El hilo público se guarda un minuto en caché (PUBLIC_THREAD, src/lib/comments/http.ts): lo decide
// su `Cache-Control`. Con `no-store` cada lectura se la saltaría.
it('leer el hilo no pide saltarse la caché', async () => {
  await call('/api/comentarios?guide=7')
  const [url, init] = fetched.mock.calls[0] as unknown as [string, RequestInit]
  expect(new Request(new URL(url, 'https://torrentearcano.com'), init).cache).toBe('default')
})

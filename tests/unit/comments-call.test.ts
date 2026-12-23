import { afterEach, expect, it, vi } from 'vitest'

import { call } from '@/components/game/comments/call'
import { requestThread } from '@/components/game/comments/thread'

// Al cerrar la pestaña el navegador corta las peticiones sin `keepalive`: el comentario se perdía
// sin avisar.
const fetched = vi.fn(async () => new Response('{}'))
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
// su `Cache-Control`. Con `no-store` cada lectura se la saltaría. Lo privado nunca pasa por ella.
it('solo la lectura del hilo público usa la caché del navegador', async () => {
  const read = (url: string, cache?: RequestCache) => call(url, undefined, cache)
  await requestThread(7, false, read)
  await requestThread(7, true, read)
  await call('/api/tablero/a1')
  await call('/api/tablero/a1', { method: 'DELETE' })
  const calls = fetched.mock.calls as unknown as [string, RequestInit][]
  expect(
    calls.map(([url, init]) => [
      url,
      new Request(new URL(url, 'https://torrentearcano.com'), init).cache,
    ]),
  ).toEqual([
    ['/api/comentarios?guide=7', 'default'],
    ['/api/comentarios/miembro?guide=7', 'no-store'],
    ['/api/tablero/a1', 'no-store'],
    ['/api/tablero/a1', 'no-store'],
  ])
})

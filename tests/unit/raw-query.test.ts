import { createServer, request, type Server } from 'node:http'
import type { AddressInfo } from 'node:net'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import { keepRawQuery, RAW_QUERY_HEADER } from '@/lib/site/raw-query'

// Next vuelve a escribir la consulta antes de llamar al proxy: «?&» le llega vacía. Contra un
// servidor HTTP de verdad, como next start: fetch y NextRequest no enseñan esa diferencia.

describe('la consulta tal como llegó', () => {
  let server: Server
  let stop: () => void

  beforeAll(async () => {
    stop = keepRawQuery()
    server = createServer((req, res) =>
      res.end(JSON.stringify(req.headers[RAW_QUERY_HEADER] ?? null)),
    )
    await new Promise<void>((ready) => server.listen(0, '127.0.0.1', ready))
  })
  afterAll(async () => {
    stop()
    await new Promise((done) => server.close(done))
  })

  const seen = (path: string, headers: Record<string, string> = {}) =>
    new Promise<unknown>((resolve, reject) => {
      const { port } = server.address() as AddressInfo
      request({ host: '127.0.0.1', port, path, headers }, (response) => {
        let body = ''
        response.on('data', (chunk) => (body += chunk))
        response.on('end', () => resolve(JSON.parse(body)))
      })
        .on('error', reject)
        .end()
    })

  it.each([
    ['/api/juegos/clasificacion?&', '?&'],
    ['/api/juegos/clasificacion?', '?'],
    ['/api/comentarios?guide=%37', '?guide=%37'],
    ['/api/comentarios?guide=7', '?guide=7'],
  ])('%s llega entera', async (path, query) => {
    expect(await seen(path)).toBe(query)
  })

  // La consulta de otras rutas puede llevar claves (?code= de Google): no se copia a ningún sitio.
  it.each([
    '/api/auth/callback/google?code=secreto',
    '/buscar?q=ocre',
    '/api/juegos/clasificacion',
    '/',
  ])('%s no lleva la cabecera', async (path) => {
    expect(await seen(path)).toBeNull()
  })

  it('la que manda el visitante no cuenta', async () => {
    const forged = { [RAW_QUERY_HEADER]: '?x=1' }
    expect(await seen('/buscar', forged)).toBeNull()
    expect(await seen('/api/juegos/clasificacion', forged)).toBeNull()
    expect(await seen('/api/juegos/clasificacion?&', forged)).toBe('?&')
  })
})

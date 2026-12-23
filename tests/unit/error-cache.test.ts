import { createServer, type RequestListener, type Server } from 'node:http'
import type { AddressInfo } from 'node:net'
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest'

import { NO_STORE, neverCacheErrors } from '@/lib/site/error-cache'
import { SEARCH_PAGE_CACHE_CONTROL } from '@/lib/site/edge-cache'

// Las cabeceras de next.config salen antes de saber si la página falla: un 500 de /buscar llevaba
// las suyas y la CDN lo guardaba cinco minutos. Contra un servidor HTTP de verdad, como next start.

let server: Server | undefined
let stop: () => void

const respond = async (listener: RequestListener) => {
  server = createServer(listener)
  await new Promise<void>((ready) => server!.listen(0, '127.0.0.1', ready))
  const { port } = server.address() as AddressInfo
  const response = await fetch(`http://127.0.0.1:${port}/buscar`)
  await response.text()
  return response
}

describe('un error del servidor nunca se guarda', () => {
  beforeAll(() => {
    stop = neverCacheErrors()
  })
  afterAll(() => stop())
  afterEach(() => new Promise((done) => server!.close(done)))

  it('un 500 pierde la cabecera pública que ya llevaba', async () => {
    const response = await respond((_req, res) => {
      res.setHeader('Cache-Control', SEARCH_PAGE_CACHE_CONTROL)
      res.statusCode = 500
      res.end('error')
    })
    expect(response.status).toBe(500)
    expect(response.headers.get('cache-control')).toBe(NO_STORE)
  })

  it('también si el estado llega con writeHead, y si no llevaba ninguna', async () => {
    const response = await respond((_req, res) => {
      res.writeHead(503, { 'Content-Type': 'text/plain' })
      res.end('error')
    })
    expect(response.status).toBe(503)
    expect(response.headers.get('cache-control')).toBe(NO_STORE)
    expect(response.headers.get('content-type')).toBe('text/plain')
  })

  it('un error que ya decía no-store se queda como estaba', async () => {
    const own = 'private, no-cache, no-store, max-age=0, must-revalidate'
    const response = await respond((_req, res) => {
      res.setHeader('Cache-Control', own)
      res.statusCode = 500
      res.end()
    })
    expect(response.headers.get('cache-control')).toBe(own)
  })

  it.each([200, 404])('un %i conserva su caché', async (status) => {
    const response = await respond((_req, res) => {
      res.setHeader('Cache-Control', SEARCH_PAGE_CACHE_CONTROL)
      res.statusCode = status
      res.end('bien')
    })
    expect(response.headers.get('cache-control')).toBe(SEARCH_PAGE_CACHE_CONTROL)
  })
})

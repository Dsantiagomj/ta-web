import { createServer, type RequestListener, type Server } from 'node:http'
import type { AddressInfo } from 'node:net'
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest'

import { NO_STORE } from '@/lib/http/reply'
import { neverCacheErrors } from '@/lib/site/error-cache'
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

  // writeHead también acepta las cabeceras como argumento, y ganan a las de setHeader.
  const PUBLIC = SEARCH_PAGE_CACHE_CONTROL
  const own = 'private, no-cache, no-store, max-age=0, must-revalidate'
  it.each<[string, unknown[], string]>([
    ['en un objeto', [{ 'Cache-Control': PUBLIC }], NO_STORE],
    ['con otras mayúsculas', [{ 'cache-control': PUBLIC }], NO_STORE],
    ['tras el mensaje de estado', ['Fallo', { 'Cache-Control': PUBLIC }], NO_STORE],
    ['tras un mensaje vacío', [undefined, { 'Cache-Control': PUBLIC }], NO_STORE],
    ['en una lista plana', [['X-Otra', 'si', 'Cache-Control', PUBLIC]], NO_STORE],
    ['en una lista tras el mensaje', ['Fallo', ['Cache-Control', PUBLIC]], NO_STORE],
    ['repetida, una ya con no-store', [['Cache-Control', own, 'cache-control', PUBLIC]], NO_STORE],
    ['con su propio no-store', [{ 'Cache-Control': own }], own],
    ['con su propio no-store en una lista', [['Cache-Control', own]], own],
  ])('un 500 con la caché en writeHead, %s', async (_, args, expected) => {
    for (const before of [false, true]) {
      const response = await respond((_req, res) => {
        // Con una cabecera ya puesta, Node mezcla las dos; sin ninguna, manda las suyas tal cual.
        if (before) res.setHeader('Cache-Control', PUBLIC)
        res.writeHead(500, ...(args as [Record<string, string>]))
        res.end('error')
      })
      expect(response.status).toBe(500)
      expect(response.statusText).toBe(args[0] === 'Fallo' ? 'Fallo' : 'Internal Server Error')
      expect(response.headers.get('cache-control')).toBe(expected)
      await new Promise((done) => server!.close(done))
    }
  })

  // Node solo admite la lista de pares si no había ninguna cabecera puesta.
  it('un 500 con la caché en writeHead, en una lista de pares', async () => {
    const response = await respond((_req, res) => {
      const pairs = [
        ['X-Otra', 'si'],
        ['Cache-Control', PUBLIC],
      ]
      res.writeHead(500, pairs as never)
      res.end('error')
    })
    expect(response.headers.get('cache-control')).toBe(NO_STORE)
    expect(response.headers.get('x-otra')).toBe('si')
  })

  it('las demás cabeceras de writeHead llegan con el error, y no cambia lo que le pasaron', async () => {
    const headers = { 'Cache-Control': PUBLIC, 'Retry-After': '5' }
    const response = await respond((_req, res) => {
      res.writeHead(503, headers)
      res.end('error')
    })
    expect(response.headers.get('retry-after')).toBe('5')
    expect(response.headers.get('cache-control')).toBe(NO_STORE)
    expect(headers['Cache-Control']).toBe(PUBLIC)
  })

  it('un 200 con la caché en writeHead la conserva', async () => {
    const response = await respond((_req, res) => {
      res.writeHead(200, { 'Cache-Control': PUBLIC })
      res.end('bien')
    })
    expect(response.headers.get('cache-control')).toBe(PUBLIC)
  })

  it('un error que ya decía no-store se queda como estaba', async () => {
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

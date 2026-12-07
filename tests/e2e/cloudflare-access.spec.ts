import { createServer, type IncomingHttpHeaders, type Server } from 'node:http'
import type { AddressInfo } from 'node:net'

import { expect, test } from '@playwright/test'

import { sendAccessToken } from './cloudflare-access'

// El service token de Cloudflare Access (SEC-1) solo va al propio sitio. Si el sitio
// redirige a otro origen (Access con un token caducado manda a su pantalla de acceso), el
// salto no lo lleva. No usa la app: dos servidores locales hacen de sitio y de otro origen.

const TOKEN = { 'CF-Access-Client-Id': 'id.prueba', 'CF-Access-Client-Secret': 'secreto-prueba' }

type Seen = { url: string; headers: IncomingHttpHeaders }

function listen(handler: (url: string, seen: Seen[]) => { status: number; location?: string }) {
  const seen: Seen[] = []
  const server = createServer((request, response) => {
    seen.push({ url: request.url ?? '', headers: request.headers })
    const { status, location } = handler(request.url ?? '', seen)
    response.writeHead(status, location ? { location } : { 'content-type': 'text/html' })
    response.end(status === 200 ? '<p>ok</p>' : '')
  })
  return new Promise<{ server: Server; origin: string; seen: Seen[] }>((resolve) => {
    server.listen(0, '127.0.0.1', () => {
      const { port } = server.address() as AddressInfo
      resolve({ server, origin: `http://127.0.0.1:${port}`, seen })
    })
  })
}

test('el token va al propio sitio y no sigue una redirección a otro origen', async ({ page }) => {
  const other = await listen(() => ({ status: 200 }))
  const app = await listen((url) =>
    url === '/admin'
      ? { status: 302, location: `${other.origin}/login` }
      : url === '/salto'
        ? { status: 302, location: '/destino' }
        : { status: 200 },
  )
  try {
    await sendAccessToken(page, app.origin, TOKEN)

    await page.goto(`${app.origin}/salto`)
    await page.goto(`${app.origin}/admin`)

    // En el propio sitio va en cada petición, también tras un salto dentro del sitio.
    for (const url of ['/salto', '/destino', '/admin']) {
      const request = app.seen.find((seen) => seen.url === url)
      expect(request?.headers['cf-access-client-secret'], url).toBe('secreto-prueba')
    }
    // El otro origen recibe la petición del salto, pero sin el token.
    expect(other.seen.map((seen) => seen.url)).toContain('/login')
    for (const request of other.seen) {
      expect(request.headers['cf-access-client-id']).toBeUndefined()
      expect(request.headers['cf-access-client-secret']).toBeUndefined()
    }
  } finally {
    app.server.close()
    other.server.close()
  }
})

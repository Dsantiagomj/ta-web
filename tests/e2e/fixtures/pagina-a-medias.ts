import { createServer } from 'node:http'
import type { AddressInfo } from 'node:net'

/**
 * Un servidor que entrega la página en dos partes, como una conexión lenta: el HTML hasta `cut`, una
 * espera y el resto. `page.route` no sirve: responde siempre de una vez.
 */
export async function serveInHalves(origin: string, path: string, cut: string) {
  const server = createServer((request, response) => {
    void (async () => {
      const answer = await fetch(new URL(request.url ?? '/', origin))
      const body = Buffer.from(await answer.arrayBuffer())
      response.writeHead(answer.status, {
        'content-type': answer.headers.get('content-type') ?? 'application/octet-stream',
      })
      const at = request.url === path ? body.indexOf(cut) : -1
      if (at < 0) return void response.end(body)
      response.write(body.subarray(0, at))
      setTimeout(() => response.end(body.subarray(at)), 700)
    })().catch(() => response.destroy())
  })
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve))
  return {
    url: `http://127.0.0.1:${(server.address() as AddressInfo).port}${path}`,
    close: () => {
      server.closeAllConnections()
      server.close()
    },
  }
}

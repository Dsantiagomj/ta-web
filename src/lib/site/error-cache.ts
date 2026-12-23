import { subscribe, unsubscribe } from 'node:diagnostics_channel'
import type { ServerResponse } from 'node:http'

// Un error del servidor nunca se guarda, ni en la CDN ni en el navegador. Next pone las cabeceras
// de next.config (la de /buscar, ./edge-cache.ts) antes de pintar la página y no las quita si
// falla, y una página no elige las suyas: el 500 salía con la caché de la página buena. El único
// momento en que ya se sabe el estado y aún se pueden cambiar es al mandar la cabecera.

export const NO_STORE = 'private, no-store'

/** El canal con el que Node avisa de cada respuesta nueva de un servidor HTTP. */
const RESPONSE_CREATED = 'http.server.response.created'

function guard(message: unknown) {
  const { response } = message as { response: ServerResponse }
  const writeHead = response.writeHead
  response.writeHead = function (this: ServerResponse, status: number, ...rest: never[]) {
    const cacheControl = String(this.getHeader('Cache-Control') ?? '')
    if (status >= 500 && !this.headersSent && !cacheControl.includes('no-store')) {
      this.setHeader('Cache-Control', NO_STORE)
    }
    return writeHead.call(this, status, ...rest)
  } as ServerResponse['writeHead']
}

/** Desde ahora, en todo el proceso (src/instrumentation.ts). Devuelve con qué pararlo. */
export function neverCacheErrors(): () => void {
  subscribe(RESPONSE_CREATED, guard)
  return () => unsubscribe(RESPONSE_CREATED, guard)
}

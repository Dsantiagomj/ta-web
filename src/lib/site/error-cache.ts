import { subscribe, unsubscribe } from 'node:diagnostics_channel'
import type { ServerResponse } from 'node:http'

import { NO_STORE } from '@/lib/http/reply'

// Un error del servidor nunca se guarda, ni en la CDN ni en el navegador. Next pone las cabeceras
// de next.config (la de /buscar, ./edge-cache.ts) antes de pintar la página y no las quita si
// falla, y una página no elige las suyas: el 500 salía con la caché de la página buena. El único
// momento en que ya se sabe el estado y aún se pueden cambiar es al mandar la cabecera.

/** El canal con el que Node avisa de cada respuesta nueva de un servidor HTTP. */
const RESPONSE_CREATED = 'http.server.response.created'

type Entry = [name: string, value: unknown]

/**
 * Las cabeceras que writeHead recibe como argumento (tras el mensaje de estado, si lo hay), en sus
 * tres formas: un objeto, una lista plana [nombre, valor, …] o una lista de pares.
 */
function headerEntries([reason, headers]: unknown[]): Entry[] {
  const given = typeof reason === 'string' ? headers : (headers ?? reason)
  if (!given || typeof given !== 'object') return []
  if (!Array.isArray(given)) return Object.entries(given)
  if (Array.isArray(given[0])) return given as Entry[]
  return given.flatMap((name, at) => (at % 2 === 0 ? [[name, given[at + 1]] as Entry] : []))
}

const isCacheControl = ([name]: Entry) => String(name).toLowerCase() === 'cache-control'

function guard(message: unknown) {
  const { response } = message as { response: ServerResponse }
  const writeHead = response.writeHead
  response.writeHead = function (this: ServerResponse, status: number, ...rest: unknown[]) {
    let args = rest
    if (status >= 500 && !this.headersSent) {
      const entries = headerEntries(rest)
      // Las del argumento ganan a las que ya estaban puestas.
      const own = entries.filter(isCacheControl).map(([, value]) => value)
      const sent = own.length ? own : [this.getHeader('Cache-Control') ?? '']
      if (!sent.every((value) => String(value).includes('no-store'))) {
        this.setHeader('Cache-Control', NO_STORE)
        // En lista plana, la única que Node admite junto a una cabecera ya puesta.
        const others = entries.filter((entry) => !isCacheControl(entry)).flat()
        args = typeof rest[0] === 'string' ? [rest[0], others] : [others]
      }
    }
    return writeHead.call(this, status, ...(args as never[]))
  } as ServerResponse['writeHead']
}

/** Desde ahora, en todo el proceso (src/instrumentation.ts). Devuelve con qué pararlo. */
export function neverCacheErrors(): () => void {
  subscribe(RESPONSE_CREATED, guard)
  return () => unsubscribe(RESPONSE_CREATED, guard)
}

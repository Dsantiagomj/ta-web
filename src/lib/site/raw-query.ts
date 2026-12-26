import { subscribe, unsubscribe } from 'node:diagnostics_channel'
import type { IncomingMessage } from 'node:http'

import { isPublicQueryRoute } from './public-query'

// La consulta tal como llegó, para el proxy. Next la lee y la vuelve a escribir antes de llamarlo:
// «?&» le llega vacía y «?guide=%37» como «?guide=7», pero para la CDN son otras direcciones, con
// su propia copia. La alternativa, skipProxyUrlNormalize, cambia lo que ve el proxy en todas las
// rutas. Aquí se copia a una cabecera, solo en las rutas públicas que guarda la CDN: la consulta de
// las demás puede llevar claves (?code= al volver de Google).

/** El canal con el que Node avisa de cada petición, antes de que la vea Next. */
const REQUEST_START = 'http.server.request.start'

export const RAW_QUERY_HEADER = 'x-ta-raw-query'

function note(message: unknown) {
  const { request } = message as { request: IncomingMessage }
  // La que mande un visitante no cuenta.
  delete request.headers[RAW_QUERY_HEADER]
  const url = request.url ?? ''
  const at = url.indexOf('?')
  if (at >= 0 && isPublicQueryRoute(url.slice(0, at))) {
    request.headers[RAW_QUERY_HEADER] = url.slice(at)
  }
}

/** Desde ahora, en todo el proceso (src/instrumentation.ts). Devuelve con qué pararlo. */
export function keepRawQuery(): () => void {
  subscribe(REQUEST_START, note)
  return () => unsubscribe(REQUEST_START, note)
}

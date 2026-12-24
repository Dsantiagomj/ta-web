import type { ErrorEvent } from '@sentry/nextjs'

/**
 * Último filtro antes de enviar un error a Sentry (docs/legacy/security.md, modelo de
 * amenazas: datos personales en terceros). dataCollection ya apaga usuario, cookies,
 * cabeceras, cuerpos y query params; esto cubre lo que se cuela igual: un correo en el
 * mensaje de un error, en una miga o en un extra, y cualquier cosa que una integración o
 * una versión futura del SDK añada al evento.
 *
 * - Sin usuario, sin cookies, sin cabeceras y sin el entorno de la petición.
 * - Sin cuerpo en las rutas de cuentas, progreso y pagos, ni en las que llevan texto de la gente.
 * - Cada texto con forma de correo (también con la @ codificada) pasa a «[correo]», salvo
 *   en la pila: las rutas de archivo no llevan datos de miembros y las de pnpm
 *   (`@sentry+core@11.8.0`) llevan @.
 */

// Cuantificadores acotados (RFC 5321: 64 para la parte local, 63 por etiqueta): sin tope, una
// URL larga sin @ costaba tiempo cuadrático y bloqueaba el proceso al enviar el error. La @
// también puede llegar codificada en una URL (%40, o %2540 si se codificó dos veces).
const EMAIL =
  /[A-Za-z0-9._%+-]{1,64}(?:@|%40|%2540)[A-Za-z0-9-]{1,63}(?:\.[A-Za-z0-9-]{1,63}){0,8}\.[A-Za-z]{2,24}/gi
const EMAIL_MARK = '[correo]'

// Rutas cuyo cuerpo puede llevar contraseñas, correos, progreso o algo escrito por un miembro
// (mensajes, comentarios, notas, nombres). Una ruta nueva que los reciba va aquí. Se comparan
// sobre la ruta normalizada (minúsculas, sin barras repetidas, decodificada).
const PRIVATE_BODY_PATHS = [
  /^\/api\/auth(\/|$)/,
  /^\/api\/progress/,
  /^\/api\/billing(\/|$)/,
  /^\/api\/correo(\/|$)/,
  /^\/api\/(comentarios|cuenta|equipo|grupos|guardadas|intercambios|notas|personajes|planificador|tablero)(\/|$)/,
]

function pathOf(url: string): string {
  // Una ruta suelta (también «//api/…», que URL leería como un host) se corta a mano.
  let path = url.split(/[?#]/)[0] ?? ''
  if (!url.startsWith('/')) {
    try {
      path = new URL(url).pathname
    } catch {
      // No es una URL: se queda la ruta cortada a mano.
    }
  }
  try {
    path = decodeURIComponent(path)
  } catch {
    // Un % suelto no se puede decodificar: se compara la ruta como vino.
  }
  return path.toLowerCase().replace(/\/{2,}/g, '/')
}

function hasPrivateBody(url: unknown): boolean {
  if (typeof url !== 'string' || !url) return false
  const path = pathOf(url)
  return PRIVATE_BODY_PATHS.some((pattern) => pattern.test(path))
}

// Los enlaces de un solo uso de las cuentas de miembros son credenciales: el token del
// reinicio va en la ruta y el de la verificación en `token=`. Longitudes acotadas, como EMAIL.
const RESET_TOKEN = /(\/reset-password\/)[^/?#\s"'<>]{1,512}/gi
const QUERY_TOKEN = /([?&]token=)[^&#\s"'<>]{1,4096}/gi
const TOKEN_MARK = '[token]'

function scrubText(text: string): string {
  return text
    .replace(EMAIL, EMAIL_MARK)
    .replace(RESET_TOKEN, `$1${TOKEN_MARK}`)
    .replace(QUERY_TOKEN, `$1${TOKEN_MARK}`)
}

const TOO_DEEP = '[demasiado anidado]'

// Recorre objetos y listas y cambia los correos de cada texto. Profundidad limitada: un
// extra con ciclos o muy anidado no debe colgar el envío del error. Lo que pasa del límite
// se cambia por una marca en vez de salir sin limpiar.
function scrubValue<T>(value: T, depth = 0): T {
  if (typeof value === 'string') return scrubText(value) as T
  if (value === null || typeof value !== 'object') return value
  if (depth > 8) return TOO_DEEP as T
  if (Array.isArray(value)) return value.map((item) => scrubValue(item, depth + 1)) as T
  const out: Record<string, unknown> = {}
  for (const [key, item] of Object.entries(value)) out[key] = scrubValue(item, depth + 1)
  return out as T
}

function scrub(event: ErrorEvent): ErrorEvent {
  delete event.user

  if (event.request) {
    const request = event.request
    // Ninguna cabecera: además de cookies y autorización llevan la IP (x-forwarded-for,
    // cf-connecting-ip) y el referer. dataCollection ya no las recoge.
    delete request.cookies
    delete request.headers
    delete request.env
    if (hasPrivateBody(request.url)) delete request.data
    if (request.url !== undefined) request.url = scrubValue(request.url)
    if (request.query_string !== undefined) request.query_string = scrubValue(request.query_string)
    if (request.data !== undefined) request.data = scrubValue(request.data)
  }

  if (event.message !== undefined) event.message = scrubValue(event.message)
  if (event.transaction !== undefined) event.transaction = scrubValue(event.transaction)
  if (event.logentry) event.logentry = scrubValue(event.logentry)
  for (const exception of event.exception?.values ?? []) {
    if (exception.value !== undefined) exception.value = scrubValue(exception.value)
  }
  if (event.breadcrumbs) event.breadcrumbs = scrubValue(event.breadcrumbs)
  if (event.extra) event.extra = scrubValue(event.extra)
  if (event.tags) event.tags = scrubValue(event.tags)
  if (event.contexts) event.contexts = scrubValue(event.contexts)

  return event
}

// Si limpiar falla (un getter que lanza, un tipo inesperado), un error de beforeSend haría que
// el SDK descartara el informe entero. Sale entonces lo mínimo, sin nada que pudo no limpiarse:
// el tipo de cada excepción, el nivel y el momento.
function minimalEvent(event: ErrorEvent): ErrorEvent {
  const types = (event.exception?.values ?? []).map((exception) => ({
    type: typeof exception.type === 'string' ? exception.type : 'Error',
  }))
  return {
    type: undefined,
    event_id: event.event_id,
    timestamp: event.timestamp,
    level: event.level,
    platform: event.platform,
    environment: event.environment,
    release: event.release,
    message: '[evento sin limpiar]',
    ...(types.length ? { exception: { values: types } } : {}),
  }
}

export function scrubSentryEvent(event: ErrorEvent): ErrorEvent {
  try {
    return scrub(event)
  } catch {
    // Avisar desde aquí volvería a pasar por esta función: sale lo mínimo, marcado como sin limpiar.
    return minimalEvent(event)
  }
}

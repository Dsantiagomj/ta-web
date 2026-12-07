import type { ErrorEvent } from '@sentry/nextjs'

/**
 * Último filtro antes de enviar un error a Sentry (docs/legacy/security.md, modelo de
 * amenazas: datos personales en terceros). dataCollection ya apaga usuario, cookies,
 * cabeceras, cuerpos y query params; esto cubre lo que se cuela igual: un correo en el
 * mensaje de un error, en una miga o en un extra, y cualquier cosa que una integración o
 * una versión futura del SDK añada al evento.
 *
 * - Sin usuario, sin cookies y sin las cabeceras de sesión o autorización.
 * - Sin cuerpo en las rutas de cuentas, progreso y pagos.
 * - Cada texto con forma de correo pasa a «[correo]», salvo en la pila: las rutas de
 *   archivo no llevan datos de miembros y las de pnpm (`@sentry+core@11.8.0`) llevan @.
 */

const EMAIL = /[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}/g
const EMAIL_MARK = '[correo]'

const SECRET_HEADERS = new Set(['cookie', 'set-cookie', 'authorization', 'proxy-authorization'])

// Rutas cuyo cuerpo puede llevar contraseñas, correos o progreso de un miembro.
const PRIVATE_BODY_PATHS = [/^\/api\/auth(\/|$)/, /^\/api\/progress/, /^\/api\/billing(\/|$)/]

function pathOf(url: string): string {
  try {
    return new URL(url, 'http://localhost').pathname
  } catch {
    return url
  }
}

function hasPrivateBody(url: string | undefined): boolean {
  if (!url) return false
  const path = pathOf(url)
  return PRIVATE_BODY_PATHS.some((pattern) => pattern.test(path))
}

function scrubText(text: string): string {
  return text.replace(EMAIL, EMAIL_MARK)
}

// Recorre objetos y listas y cambia los correos de cada texto. Profundidad limitada: un
// extra con ciclos o muy anidado no debe colgar el envío del error.
function scrubValue<T>(value: T, depth = 0): T {
  if (typeof value === 'string') return scrubText(value) as T
  if (depth > 8 || value === null || typeof value !== 'object') return value
  if (Array.isArray(value)) return value.map((item) => scrubValue(item, depth + 1)) as T
  const out: Record<string, unknown> = {}
  for (const [key, item] of Object.entries(value)) out[key] = scrubValue(item, depth + 1)
  return out as T
}

export function scrubSentryEvent(event: ErrorEvent): ErrorEvent {
  delete event.user

  if (event.request) {
    const request = event.request
    delete request.cookies
    if (request.headers) {
      request.headers = Object.fromEntries(
        Object.entries(request.headers).filter(([name]) => !SECRET_HEADERS.has(name.toLowerCase())),
      )
    }
    if (hasPrivateBody(request.url)) delete request.data
    if (request.url) request.url = scrubText(request.url)
    if (typeof request.query_string === 'string') {
      request.query_string = scrubText(request.query_string)
    }
    if (request.data !== undefined) request.data = scrubValue(request.data)
  }

  if (event.message) event.message = scrubText(event.message)
  if (event.transaction) event.transaction = scrubText(event.transaction)
  if (event.logentry) event.logentry = scrubValue(event.logentry)
  for (const exception of event.exception?.values ?? []) {
    if (exception.value) exception.value = scrubText(exception.value)
  }
  if (event.breadcrumbs) event.breadcrumbs = scrubValue(event.breadcrumbs)
  if (event.extra) event.extra = scrubValue(event.extra)
  if (event.tags) event.tags = scrubValue(event.tags)
  if (event.contexts) event.contexts = scrubValue(event.contexts)

  return event
}

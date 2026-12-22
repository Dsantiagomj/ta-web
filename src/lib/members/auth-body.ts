import { readTextLimited } from '@/lib/http/body'

/**
 * El cuerpo más grande que acepta /api/auth/*. Lo más largo que manda la web (registro, cambio
 * de contraseña o de correo) no llega a 1 KB.
 */
export const AUTH_BODY_MAX_BYTES = 8 * 1024

/**
 * La petición con su cuerpo ya leído, sin pasar de AUTH_BODY_MAX_BYTES, para Better Auth y sus
 * hooks (que lo clonan y lo leen). Null si es más grande: se responde sin leer el resto. Un GET,
 * un HEAD o una petición sin cuerpo (cerrar sesión) sigue tal cual.
 */
export async function withBoundedBody(request: Request): Promise<Request | null> {
  if (request.method === 'GET' || request.method === 'HEAD' || !request.body) return request
  const body = await readTextLimited(request, AUTH_BODY_MAX_BYTES)
  if (body === null) return null
  const headers = new Headers(request.headers)
  // El nuevo cuerpo lleva su propia longitud.
  headers.delete('content-length')
  return new Request(request.url, {
    method: request.method,
    headers,
    body,
    signal: request.signal,
  })
}

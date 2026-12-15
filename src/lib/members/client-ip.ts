// La IP del visitante para los límites de uso de /api/auth (docs/legacy/security.md, «Spoofed
// client IP to dodge per-IP limits»). Better Auth la lee de cf-connecting-ip (auth.ts), pero el
// origen de Railway (*.up.railway.app) es público: una petición enviada ahí se salta Cloudflare
// y puede traer cualquier cf-connecting-ip. Cloudflare demuestra que la petición pasó por él
// añadiendo el secreto compartido en x-ta-edge (una Transform Rule); sin él, la IP es la que
// pone Railway en X-Real-IP, que el cliente no puede escribir.
import { createHash, timingSafeEqual } from 'node:crypto'

type Env = Record<string, string | undefined>

export const EDGE_HEADER = 'x-ta-edge'
const CLIENT_IP_HEADER = 'cf-connecting-ip'
const RAILWAY_IP_HEADER = 'x-real-ip'
const MIN_EDGE_SECRET_LENGTH = 32

/** El secreto que Cloudflare añade en x-ta-edge. En producción falta o es corto: error. */
export function edgeSecretFrom(env: Env): string | undefined {
  const secret = env.EDGE_SECRET?.trim() || undefined
  if (env.NODE_ENV === 'production' && (!secret || secret.length < MIN_EDGE_SECRET_LENGTH)) {
    throw new Error(
      `EDGE_SECRET falta o tiene menos de ${MIN_EDGE_SECRET_LENGTH} caracteres (openssl rand -hex 32)`,
    )
  }
  return secret
}

// Compara resúmenes del mismo largo: el tiempo no dice cuántos caracteres acertó el cliente.
function sameSecret(given: string, expected: string): boolean {
  const digest = (value: string) => createHash('sha256').update(value).digest()
  return timingSafeEqual(digest(given), digest(expected))
}

/**
 * Si la petición pasó por Cloudflare: trae el secreto en x-ta-edge. Sin secreto configurado
 * (dev, pruebas) no hay nada que probar. El host del panel la exige (src/lib/site/panel-host.ts):
 * Railway enruta por la cabecera Host, así que sin ella su origen serviría el panel sin
 * Cloudflare Access.
 */
export function cameThroughEdge(headers: Headers, edgeSecret: string | undefined): boolean {
  if (!edgeSecret) return true
  const given = headers.get(EDGE_HEADER)
  return Boolean(given && sameSecret(given, edgeSecret))
}

/**
 * Una copia de la petición en la que cf-connecting-ip es de fiar: el de Cloudflare si trae el
 * secreto, si no el X-Real-IP de Railway (o ninguno). El secreto nunca sigue hacia Better Auth.
 * `onUnproven` se llama cuando hay secreto configurado y llega un cf-connecting-ip sin él: o
 * alguien entra por el origen de Railway, o falta la regla de Cloudflare.
 */
export function withTrustedClientIp(
  request: Request,
  edgeSecret: string | undefined,
  onUnproven?: () => void,
): Request {
  const headers = new Headers(request.headers)
  const fromCloudflare = Boolean(edgeSecret) && cameThroughEdge(headers, edgeSecret)
  headers.delete(EDGE_HEADER)
  if (!fromCloudflare) {
    if (edgeSecret && headers.has(CLIENT_IP_HEADER)) onUnproven?.()
    const railwayIp = headers.get(RAILWAY_IP_HEADER)
    if (railwayIp) headers.set(CLIENT_IP_HEADER, railwayIp)
    else headers.delete(CLIENT_IP_HEADER)
  }
  return new Request(request, { headers })
}

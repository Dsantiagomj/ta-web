import { readTextLimited } from './body'
import { reply } from './reply'

export type JsonBodyRules = {
  /** El cuerpo más grande que se lee, en bytes. */
  maxBytes: number
  /** Las únicas claves que admite. Sin ellas, admite cualquiera. */
  keys?: readonly string[]
  /** El error de un 400, si la ruta usa uno solo; si no, `invalid_json` o `invalid_body`. */
  error?: string
  /** Vale venir sin cuerpo, que es un objeto vacío, y no se mira el tipo. */
  optional?: boolean
}

/**
 * El cuerpo JSON de una petición, que tiene que ser un objeto, o la respuesta que toca: tipo
 * distinto (415), demasiado grande (413 `too_large`), y JSON roto, otra cosa que no es un objeto o
 * una clave de más (400).
 */
export async function readJsonBody(
  request: Request,
  { maxBytes, keys, error, optional = false }: JsonBodyRules,
): Promise<Record<string, unknown> | Response> {
  const type = request.headers.get('content-type')?.toLowerCase()
  if (!optional && !type?.startsWith('application/json')) return reply(415)
  const text = await readTextLimited(request, maxBytes)
  if (text === null) return reply(413, { error: 'too_large' })
  if (optional && text.trim() === '') return {}
  let body: unknown
  try {
    body = JSON.parse(text)
  } catch {
    return reply(400, { error: error ?? 'invalid_json' })
  }
  const valid =
    typeof body === 'object' &&
    body !== null &&
    !Array.isArray(body) &&
    (!keys || Object.keys(body).every((key) => keys.includes(key)))
  return valid ? (body as Record<string, unknown>) : reply(400, { error: error ?? 'invalid_body' })
}

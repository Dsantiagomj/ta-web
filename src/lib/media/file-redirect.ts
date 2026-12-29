import { mediaBaseUrl } from './base-url'

type Env = Record<string, string | undefined>

/** Donde Payload sirve los archivos de `media` mientras no hay dominio de R2. */
const MEDIA_FILE_PATH = '/api/media/file/'

/**
 * A dónde va `/api/media/file/<nombre>` cuando las imágenes salen del dominio de R2
 * (MEDIA_BASE_URL): el mismo archivo en ese dominio. Con MEDIA_BASE_URL, storage-s3 deja de
 * servir esa ruta (src/lib/media/storage.ts), pero la siguen pidiendo las páginas guardadas en
 * la CDN y los enlaces de fuera. Es exacto porque ningún registro de `media` tiene prefijo: la
 * clave en el bucket es el nombre del archivo.
 *
 * Sin MEDIA_BASE_URL, o si la ruta no es la de un archivo, null: la petición sigue su camino.
 * No importa storage.ts para no meter el SDK de S3 en el proxy.
 */
export function mediaFileRedirect(pathname: string, env: Env): string | null {
  const baseUrl = mediaBaseUrl(env)
  if (!baseUrl || !pathname.startsWith(MEDIA_FILE_PATH)) return null
  let filename: string
  try {
    filename = decodeURIComponent(pathname.slice(MEDIA_FILE_PATH.length))
  } catch {
    return null
  }
  if (!filename) return null
  return `${baseUrl}/${filename.split('/').map(encodeURIComponent).join('/')}`
}

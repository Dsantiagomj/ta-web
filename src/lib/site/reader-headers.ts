import { READER_PATH } from '../dofus-import/client/reader-files'

/**
 * El lector de texto de «Importar desde Dofus» (public/lector) pesa varios megas y su carpeta
 * lleva la versión: se baja una vez y no se vuelve a pedir.
 */
export async function readerHeaders() {
  return [
    {
      source: `${READER_PATH}/:path*`,
      headers: [{ key: 'Cache-Control', value: 'public, max-age=31536000, immutable' }],
    },
  ]
}

import type { CollectionConfig } from 'payload'

import { panelStrings } from '../lib/admin/strings'
import { IMAGE_WIDTHS, imageSizeName, mediaImageSizes } from '../lib/media/sizes'
import { mediaStaticDir } from '../lib/media/static-dir'
import { refuseGameAssetDelete, refuseReferencedDelete } from './delete-guard'
import { isAdmin, isPanelUserField } from './editorial-access'
import { revalidateMediaAfterChange, revalidateMediaAfterDelete } from './revalidate-guides'

/** Vacío o una URL http(s). Devuelve true o el mensaje de error, como espera Payload. */
export function validateOptionalUrl(value: string | null | undefined): true | string {
  if (!value) return true
  try {
    const { protocol } = new URL(value)
    if (protocol === 'http:' || protocol === 'https:') return true
  } catch {
    // Cae al mensaje de error.
  }
  return 'Tiene que ser una URL que empiece por http:// o https://'
}

/**
 * La dirección de la página o la imagen en Squarespace: la pone la importación. Torre no la
 * edita, y en lo nuevo, que no la tiene, no sale.
 */
export const originalUrlAdmin = {
  readOnly: true,
  condition: (data: { originalUrl?: unknown } | undefined) => Boolean(data?.originalUrl),
  description: panelStrings.originalUrl.description,
}

// Imágenes y archivos. Van a Cloudflare R2 cuando está configurado y al disco local si no.
// Payload guarda el ancho y el alto del original y, al subirlo (panel o importación), genera
// sus variantes AVIF y WebP junto a él (ver AGENTS.md, Media). Nunca al pedir la imagen.
/**
 * Un día en el navegador y en la CDN; una semana más servida vieja mientras se refresca.
 * No es immutable: regenerar los tamaños (src/lib/media/regenerate.ts) reescribe los
 * mismos archivos, y un archivo nuevo siempre tiene otro nombre.
 */
export const MEDIA_CACHE_CONTROL = 'public, max-age=86400, stale-while-revalidate=604800'

export const Media: CollectionConfig = {
  slug: 'media',
  labels: { singular: 'Imagen', plural: 'Imágenes' },
  admin: {
    group: panelStrings.groups.media,
    hideAPIURL: true,
    defaultColumns: ['filename', 'alt', 'updatedAt'],
    listSearchableFields: ['alt', 'filename'],
  },
  // Subir y editar, cualquier cuenta del panel; borrar, solo un administrador (A-15).
  access: {
    read: () => true,
    delete: isAdmin,
  },
  // Las guías pintan el texto alternativo y el tamaño de sus imágenes.
  hooks: {
    afterChange: [revalidateMediaAfterChange],
    // No se borra el arte del juego ni una imagen que sale en una guía (A-17).
    beforeDelete: [refuseGameAssetDelete, refuseReferencedDelete('media')],
    afterDelete: [revalidateMediaAfterDelete],
  },
  fields: [
    {
      // Opcional (Torre, 2026-12-07): describir cada captura frenaba subir una guía. Vacío,
      // la guía usa el pie o su título (src/lib/guides/page.ts, guideContent).
      name: 'alt',
      label: 'Texto alternativo',
      type: 'text',
      localized: true,
      admin: { description: panelStrings.media.altDescription },
    },
    {
      name: 'credits',
      label: 'Créditos',
      type: 'text',
      localized: true,
      admin: { description: panelStrings.media.creditsDescription },
    },
    {
      // El refresco de datos del juego busca por ella lo que ya subió: nunca duplica.
      name: 'gameAsset',
      label: 'Arte del juego',
      type: 'text',
      unique: true,
      index: true,
      admin: {
        readOnly: true,
        // Solo lo pone el refresco de DofusDB: en una imagen subida a mano no sale.
        condition: (data) => Boolean(data?.gameAsset),
        description: 'Arte del juego que llegó con sus datos, como los renders de PNJ.',
      },
    },
    {
      name: 'originalUrl',
      label: panelStrings.originalUrl.label,
      type: 'text',
      validate: validateOptionalUrl,
      // De dónde vino la imagen en la importación: no es de la web.
      access: { read: isPanelUserField },
      admin: originalUrlAdmin,
    },
  ],
  upload: {
    // Sin R2, en el disco: ./media, o la carpeta de su base en las pruebas (MEDIA_STATIC_DIR).
    staticDir: mediaStaticDir(),
    // Solo imágenes rasterizadas (todo lo subido hasta 2026-12-14 es png, jpeg, webp o gif): un
    // SVG o un HTML ejecutaría código al abrirlo desde el dominio de los archivos.
    mimeTypes: ['image/png', 'image/jpeg', 'image/webp', 'image/gif', 'image/avif'],
    imageSizes: mediaImageSizes,
    adminThumbnail: imageSizeName('webp', IMAGE_WIDTHS[0]),
    // Sin esta cabecera, cada visita vuelve a pedir cada imagen a la web, que la lee de R2:
    // el grueso del tráfico de salida de Railway. La CDN de Railway respeta el max-age.
    modifyResponseHeaders: ({ headers }) => {
      headers.set('Cache-Control', MEDIA_CACHE_CONTROL)
      return headers
    },
  },
}

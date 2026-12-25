// Lo que sobra en cualquier lectura de Payload que va a la caché de Next (./cache-size.ts): los
// documentos de Media enteros, con sus datos de archivo y sus ocho tamaños, y las correcciones
// de Torre vacías. Código puro.

type Size = { url?: string | null; width?: number | null; height?: number | null }

/** Un documento de Media poblado: los únicos con nombre de archivo y tipo MIME. */
const isMedia = (value: object): value is Record<string, unknown> =>
  'filename' in value && 'mimeType' in value && 'url' in value

/**
 * Solo lo que leen mediaImageAsset y el texto alternativo (src/lib/media/image-asset.ts), y de
 * sus tamaños solo los que tienen archivo.
 */
function compactMedia(media: Record<string, unknown>) {
  const sizes = Object.entries((media.sizes ?? {}) as Record<string, Size | null>).flatMap(
    ([name, size]) =>
      size?.url ? [[name, { url: size.url, width: size.width, height: size.height }] as const] : [],
  )
  return {
    id: media.id,
    alt: media.alt,
    url: media.url,
    width: media.width,
    height: media.height,
    sizes: Object.fromEntries(sizes),
  }
}

/** Una corrección vacía no corrige nada (src/lib/game-data/correction.ts). */
const isEmptyCorrection = (value: unknown) =>
  Boolean(value) &&
  typeof value === 'object' &&
  Object.values(value as object).every((field) => field === null || field === undefined)

function compact(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(compact)
  if (!value || typeof value !== 'object') return value
  if (isMedia(value)) return compactMedia(value)
  return Object.fromEntries(
    Object.entries(value).flatMap(([key, field]) =>
      key === 'correction' && isEmptyCorrection(field) ? [] : [[key, compact(field)]],
    ),
  )
}

/** El valor con cada documento de Media recortado y sin las correcciones vacías. */
export const compactValue = <T>(value: T): T => compact(value) as T

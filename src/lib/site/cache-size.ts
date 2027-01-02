// Lo que pesa lo que guarda la caché de una lectura (la página de cada documento, el índice de
// metalogros, los sitios del tablero). Cada visita que genera una página la abre y la lee entera,
// así que se avisa si crece demasiado. El límite es el de la caché de Next, 2 MB por entrada: la
// nuestra (./compressed-cache.ts) no lo tiene, pero si se vuelve a la suya, una entrada mayor no se
// guarda y se recalcula en cada petición. Aquí se mide como lo mide Next.
import * as Sentry from '@sentry/nextjs'

/** El límite de Next para una entrada de la caché de datos. */
export const CACHE_ENTRY_LIMIT = 2 * 1024 * 1024

/** Tres cuartos del límite: con la entrada más grande de hoy (la checklist más larga, 1,4 MB) aún no salta. */
export const CACHE_ENTRY_WARN_AT = CACHE_ENTRY_LIMIT * 0.75

/** Lo que mide Next antes de guardar (incremental-cache): el JSON de la entrada, con el valor dentro como texto. */
export const cacheEntrySize = (value: unknown) =>
  JSON.stringify({
    kind: 'FETCH',
    data: { headers: {}, body: JSON.stringify(value), status: 200, url: '' },
    revalidate: 600,
  }).length

/** Qué lectura es, para el aviso. */
export interface CachedRead {
  /** De qué lectura del sitio: `checklists`, `logros`, `metalogros`. */
  area: string
  slug: string
  /** Cómo se dice: «La checklist dofus-ocre». */
  label: string
  /** Dónde se recorta. */
  trimIn: string
}

type Report = (message: string, info: { area: string; slug: string; size: number }) => void

/**
 * Al log y a Sentry (sin SDK iniciado, local y CI, no envía nada), un aviso por entrada
 * (fingerprint) para recortarla antes de que llegue.
 */
const reportNearLimit: Report = (message, { area, slug, size }) => {
  console.warn(message)
  Sentry.captureMessage(message, {
    level: 'warning',
    fingerprint: ['cache-near-limit', area, slug],
    tags: { area: `${area}-cache` },
    extra: { slug, size },
  })
}

/** Las ya avisadas: una misma entrada se vuelve a leer muchas veces al día, y cada aviso gasta cuota de Sentry. */
const reported = new Set<string>()

/** El mismo valor; si su entrada pasa del umbral, un aviso por proceso con cuál es y los MB. */
export function warnNearCacheLimit<T>(
  { area, slug, label, trimIn }: CachedRead,
  value: T,
  report: Report = reportNearLimit,
): T {
  if (value === null) return value
  const size = cacheEntrySize(value)
  const key = `${area}:${slug}`
  if (size >= CACHE_ENTRY_WARN_AT && !reported.has(key)) {
    reported.add(key)
    const mb = (size / 1024 / 1024).toFixed(2)
    report(
      `${label} pesa ${mb} MB en la caché de Next, cerca del límite de 2 MB ` +
        `(${Math.round((size / CACHE_ENTRY_LIMIT) * 100)}%): recórtala en ${trimIn}.`,
      { area, slug, size },
    )
  }
  return value
}

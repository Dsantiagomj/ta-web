// Lo que pesa lo que guarda la caché de una lectura (la página de cada documento, el índice de
// metalogros, los sitios del tablero). Next no guarda una entrada de unstable_cache de más de 2 MB (la deja pasar, sirve la
// vieja y recalcula en cada petición), y solo lo dice en un log. Aquí se mide como lo mide Next y
// se avisa antes de llegar.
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
 * (fingerprint) para enterarse antes de que Next deje de guardarla.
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

/** El mismo valor; si su entrada pasa del umbral, un aviso con cuál es y los MB. */
export function warnNearCacheLimit<T>(
  { area, slug, label, trimIn }: CachedRead,
  value: T,
  report: Report = reportNearLimit,
): T {
  if (value === null) return value
  const size = cacheEntrySize(value)
  if (size >= CACHE_ENTRY_WARN_AT) {
    const mb = (size / 1024 / 1024).toFixed(2)
    report(
      `${label} pesa ${mb} MB en la caché de Next, cerca del límite de 2 MB ` +
        `(${Math.round((size / CACHE_ENTRY_LIMIT) * 100)}%): recórtala en ${trimIn}.`,
      { area, slug, size },
    )
  }
  return value
}

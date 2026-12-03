// Lo que pesa lo que guarda la caché de una checklist (published.ts). Next no guarda una entrada
// de unstable_cache de más de 2 MB (la deja pasar, sirve la vieja y recalcula en cada petición),
// y solo lo dice en un log. Aquí se mide como lo mide Next y se avisa antes de llegar.

/** El límite de Next para una entrada de la caché de datos. */
export const CACHE_ENTRY_LIMIT = 2 * 1024 * 1024

/** Tres cuartos del límite: con la checklist más larga de hoy (1,4 MB) aún no salta. */
export const CACHE_ENTRY_WARN_AT = CACHE_ENTRY_LIMIT * 0.75

/** Lo que mide Next antes de guardar (incremental-cache): el JSON de la entrada, con el valor dentro como texto. */
export const cacheEntrySize = (value: unknown) =>
  JSON.stringify({
    kind: 'FETCH',
    data: { headers: {}, body: JSON.stringify(value), status: 200, url: '' },
    revalidate: 600,
  }).length

/** El mismo valor; si su entrada pasa del umbral, un aviso con el slug y los MB. */
export function warnNearCacheLimit<T>(
  slug: string,
  value: T,
  log: (message: string, info: { slug: string; size: number }) => void = console.warn,
): T {
  if (value === null) return value
  const size = cacheEntrySize(value)
  if (size >= CACHE_ENTRY_WARN_AT) {
    const mb = (size / 1024 / 1024).toFixed(2)
    log(
      `La checklist ${slug} pesa ${mb} MB en la caché de Next, cerca del límite de 2 MB ` +
        `(${Math.round((size / CACHE_ENTRY_LIMIT) * 100)}%): recórtala en src/lib/checklists/compact.ts.`,
      { slug, size },
    )
  }
  return value
}

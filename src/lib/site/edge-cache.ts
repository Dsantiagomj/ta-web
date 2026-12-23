// Cuánto guarda la CDN de Railway las rutas dinámicas que son iguales para todos (SA-14). Al
// publicar solo se vacía el HTML (./cdn-purge.ts): la documentación de Railway cuenta el XML
// como estático, que ese vaciado deja, y no dice nada del JSON. Por eso el s-maxage es corto y
// no hay stale-while-revalidate: es lo que tarda en salir lo publicado si nadie vacía la copia.

/** /sitemap.xml: los buscadores lo leen de vez en cuando, y una hora de retraso no les cambia nada. */
export const SITEMAP_CACHE_CONTROL = 'public, max-age=0, s-maxage=3600'

/**
 * /buscar es HTML: publicar lo vacía. Va en next.config porque una página dinámica no elige sus
 * cabeceras; si la página falla, ./error-cache.ts la cambia por no-store.
 */
export const SEARCH_PAGE_CACHE_CONTROL = 'public, max-age=0, s-maxage=300'

/** Las cabeceras de next.config para /buscar. */
export async function searchPageHeaders() {
  return [
    { source: '/buscar', headers: [{ key: 'Cache-Control', value: SEARCH_PAGE_CACHE_CONTROL }] },
  ]
}

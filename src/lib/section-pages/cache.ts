// Caché de lo que el menú lee de las páginas de clase y de mazmorra: lo leído de Postgres,
// con esta etiqueta. La caducan los hooks de las dos colecciones. Lo que se escribe fuera del
// servidor (la importación) se ve como mucho tras SECTION_PAGES_REVALIDATE segundos.

import { DATA_CACHE_REVALIDATE } from '../site/data-cache'

export const SECTION_PAGES_TAG = 'section-pages'

/** Un día, como toda la caché de datos (src/lib/site/data-cache.ts). */
export const SECTION_PAGES_REVALIDATE = DATA_CACHE_REVALIDATE

// Caché de la colección redirects, como la de las páginas (src/lib/pages/cache.ts): lo que se
// guarda es la tabla entera leída de Postgres, con esta etiqueta. La caducan los hooks de la
// colección, que también escriben las filas que crea la web al cambiar una dirección.

import { DATA_CACHE_REVALIDATE } from '../site/data-cache'

export const REDIRECTS_TAG = 'redirects'

/** Un día, como toda la caché de datos (src/lib/site/data-cache.ts). */
export const REDIRECTS_REVALIDATE = DATA_CACHE_REVALIDATE

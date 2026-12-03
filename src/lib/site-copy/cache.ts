// Caché de los textos del sitio (Ajustes del sitio, Portada e índices), como la de las
// páginas (src/lib/pages/cache.ts): lo que se guarda es lo leído de Postgres, con esta
// etiqueta. La caducan los hooks de los dos globales al guardar. Lo que se escribe fuera del
// servidor (pnpm seed:site-copy) se ve como mucho tras SITE_COPY_REVALIDATE segundos.

import { DATA_CACHE_REVALIDATE } from '../site/data-cache'

export const SITE_COPY_TAG = 'site-copy'

/** Un día, como toda la caché de datos (src/lib/site/data-cache.ts). */
export const SITE_COPY_REVALIDATE = DATA_CACHE_REVALIDATE

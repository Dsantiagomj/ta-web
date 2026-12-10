// Caché de las guías de Dofus, como la de las páginas de logro (src/lib/achievements/cache.ts):
// lo que se guarda es lo leído de Postgres, con esta etiqueta. La caducan los hooks de las
// guías de Dofus y de lo que enseñan: las páginas de logro y sus metalogros (las misiones de
// cada logro), las guías de misión (los enlaces de esas misiones) y Media (iconos, renders y
// capturas). Lo que se escribe fuera del servidor (la importación) se ve como mucho tras
// DOFUS_GUIDES_REVALIDATE segundos.
//
// Esta etiqueta marca las listas (el menú, las cifras, la búsqueda, los índices); la lectura de
// la página de cada documento lleva docTag y dataTag (src/lib/site/doc-tag.ts). Los hooks solo
// la caducan cuando cambia algo que leen las listas (src/collections/revalidate-guides.ts).

import { DATA_CACHE_REVALIDATE } from '../site/data-cache'

export const DOFUS_GUIDES_TAG = 'dofus-guides'

/** Un día, como toda la caché de datos (src/lib/site/data-cache.ts). */
export const DOFUS_GUIDES_REVALIDATE = DATA_CACHE_REVALIDATE

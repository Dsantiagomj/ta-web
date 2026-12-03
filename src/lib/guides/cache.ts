// Caché de las páginas de guía (AGENTS.md, Next rules, Revalidate on publish).
//
// El layout lee la cookie del modo, así que cada página se pinta en cada petición; lo que
// se guarda en caché es la guía leída de Postgres (unstable_cache), con esta etiqueta. Los
// hooks de quest-guides y media la revalidan al guardar desde el panel. Lo que se escribe
// fuera del servidor (la importación, pnpm data:quests) no puede avisarle: se ve como
// mucho tras GUIDE_PAGES_REVALIDATE segundos.

import { DATA_CACHE_REVALIDATE } from '../site/data-cache'

export const GUIDE_PAGES_TAG = 'guide-pages'

/** Un día, como toda la caché de datos (src/lib/site/data-cache.ts). */
export const GUIDE_PAGES_REVALIDATE = DATA_CACHE_REVALIDATE

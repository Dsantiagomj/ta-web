// Caché de las checklists, como la de las guías de Dofus (src/lib/dofus-guides/cache.ts): lo
// que se guarda es lo leído de Postgres, con esta etiqueta. La caducan los hooks de las
// checklists y de lo que enseña su página: las guías de misión y las páginas de logro (sus
// enlaces), las guías de Dofus (el huevo y el color) y Media (iconos, banners y figuras).
// Las misiones solo las escribe pnpm data:quests, fuera de Next, donde no hay caché que
// caducar: lo que cambia (nombres, niveles, objetivos), como lo de la importación, se ve
// como mucho tras CHECKLISTS_REVALIDATE segundos.
// El índice /checklists y el menú comparten una lectura (loadChecklists) con esta etiqueta.
//
// Esta etiqueta marca las listas (el menú, las cifras, la búsqueda, los índices); la lectura de
// la página de cada documento lleva docTag y dataTag (src/lib/site/doc-tag.ts). Los hooks solo
// la caducan cuando cambia algo que leen las listas (src/collections/revalidate-guides.ts).

import { DATA_CACHE_REVALIDATE } from '../site/data-cache'

export const CHECKLISTS_TAG = 'checklists'

/**
 * El porcentaje de los carteles del índice (GET /api/checklists/poster-progress) lee los pasos
 * de todas las checklists publicadas: caduca también cuando una checklist cambia solo su página.
 */
export const CHECKLIST_POSTER_TAG = 'checklist-poster'

/** Un día, como toda la caché de datos (src/lib/site/data-cache.ts). */
export const CHECKLISTS_REVALIDATE = DATA_CACHE_REVALIDATE

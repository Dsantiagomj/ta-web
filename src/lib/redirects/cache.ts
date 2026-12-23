// Caché de la colección redirects, como la de las páginas (src/lib/pages/cache.ts): lo que se
// guarda es la tabla entera leída de Postgres, con esta etiqueta. La caducan los hooks de la
// colección, que también escriben las filas que crea la web al cambiar una dirección.

import { ACHIEVEMENT_PAGES_TAG } from '../achievements/cache'
import { CHECKLISTS_TAG } from '../checklists/cache'
import { DOFUS_GUIDES_TAG } from '../dofus-guides/cache'
import { GUIDE_PAGES_TAG } from '../guides/cache'
import { PAGES_TAG } from '../pages/cache'
import { DATA_CACHE_REVALIDATE } from '../site/data-cache'

export const REDIRECTS_TAG = 'redirects'

/** Un día, como toda la caché de datos (src/lib/site/data-cache.ts). */
export const REDIRECTS_REVALIDATE = DATA_CACHE_REVALIDATE

/**
 * Las etiquetas de la lista de direcciones que pregunta el proxy (loadSlugLookup): las de todas
 * las páginas y las cambiadas. Caducar cualquiera tira también su copia en memoria
 * (src/lib/redirects/slug-snapshot.ts).
 */
export const SLUG_LOOKUP_TAGS = [
  GUIDE_PAGES_TAG,
  ACHIEVEMENT_PAGES_TAG,
  DOFUS_GUIDES_TAG,
  CHECKLISTS_TAG,
  PAGES_TAG,
  REDIRECTS_TAG,
]

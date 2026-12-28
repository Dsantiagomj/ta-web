import { unstable_cache } from 'next/cache'
import type { Payload } from 'payload'

import { ACHIEVEMENT_PAGES_TAG } from '../achievements/cache'
import { CHECKLISTS_TAG } from '../checklists/cache'
import { DOFUS_GUIDES_TAG } from '../dofus-guides/cache'
import { GUIDE_PAGES_TAG } from '../guides/cache'
import { PAGES_TAG } from '../pages/cache'
import { SITE_COPY_TAG } from '../site-copy/cache'
import { DATA_CACHE_REVALIDATE } from '../site/data-cache'
import { keyedRead, sharedRead } from '../site/shared-read'
import type { SearchIndex } from './guide-index'
import { readSearchIndex } from './read-index'

// El índice de la búsqueda en caché, el mismo para el endpoint de las islas
// (src/endpoints/search-index.ts) y para la página /buscar, que busca sin JavaScript. Con las
// etiquetas de cada cosa (src/lib/guides/cache.ts, src/lib/achievements/cache.ts,
// src/lib/dofus-guides/cache.ts, src/lib/checklists/cache.ts, src/lib/pages/cache.ts,
// src/lib/site-copy/cache.ts, por los nombres de las secciones): sus
// hooks las caducan al guardar, así que lo recién publicado sale en la siguiente petición.

/**
 * El índice como lo ve un visitante anónimo: se lee con payload, nunca con el usuario. No usa
 * cachedList (src/lib/site/cached-read.ts), que abre su propio Payload: aquí lo da quien llama.
 */
export function cachedSearchIndex(payload: Payload): Promise<SearchIndex> {
  return unstable_cache(
    keyedRead(() => sharedRead('site-search-index', () => readSearchIndex(payload))),
    ['site-search-index', 'own-pages'],
    {
      tags: [
        GUIDE_PAGES_TAG,
        ACHIEVEMENT_PAGES_TAG,
        DOFUS_GUIDES_TAG,
        CHECKLISTS_TAG,
        PAGES_TAG,
        SITE_COPY_TAG,
      ],
      revalidate: DATA_CACHE_REVALIDATE,
    },
  )()
}

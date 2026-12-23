import config from '@payload-config'
import { unstable_cache } from 'next/cache'
import { getPayload } from 'payload'

import { REDIRECTS_REVALIDATE, REDIRECTS_TAG } from './cache'
import { readSlugRedirects } from './queries'

// La tabla de redirecciones de dirección cambiada, en caché con su etiqueta (./cache.ts), que
// caducan los hooks de la colección redirects.
export const readCachedRedirects = unstable_cache(
  async () => readSlugRedirects(await getPayload({ config })),
  ['slug-redirects'],
  { tags: [REDIRECTS_TAG], revalidate: REDIRECTS_REVALIDATE },
)

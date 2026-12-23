import { cachedList } from '../site/cached-read'

import { REDIRECTS_TAG } from './cache'
import { readSlugRedirects } from './queries'

// La tabla de redirecciones de dirección cambiada, en caché con su etiqueta (./cache.ts), que
// caducan los hooks de la colección redirects.
export const readCachedRedirects = cachedList('slug-redirects', [REDIRECTS_TAG], readSlugRedirects)

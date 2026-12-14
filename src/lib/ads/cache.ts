// Caché de «Publicidad» (src/globals/Ads.ts): lo leído de Postgres, con esta etiqueta, que el hook
// del global caduca al guardar. La leen el layout (el script de los anuncios) y /ads.txt.

import { DATA_CACHE_REVALIDATE } from '../site/data-cache'

export const ADS_TAG = 'ads'

/** Un día, como toda la caché de datos (src/lib/site/data-cache.ts). */
export const ADS_REVALIDATE = DATA_CACHE_REVALIDATE

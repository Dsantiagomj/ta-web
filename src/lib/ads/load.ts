import { cachedList } from '../site/cached-read'

import { ADS_TAG } from './cache'
import { type AdsSettings, resolveAds } from './networks'

/**
 * «Publicidad», en caché (src/lib/ads/cache.ts). El global solo lo leen los administradores del
 * panel (las direcciones de los scripts no son secretas, pero la API no tiene por qué darlas):
 * aquí lo lee el servidor, sin cuenta, para el layout y /ads.txt.
 */
export const loadAdsSettings = cachedList('ads', [ADS_TAG], async (payload): Promise<AdsSettings> =>
  resolveAds(await payload.findGlobal({ slug: 'ads', depth: 0, overrideAccess: true })),
)

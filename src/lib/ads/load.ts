import config from '@payload-config'
import { unstable_cache } from 'next/cache'
import { getPayload } from 'payload'

import { ADS_REVALIDATE, ADS_TAG } from './cache'
import { type AdsSettings, resolveAds } from './networks'

/**
 * «Publicidad», en caché (src/lib/ads/cache.ts). El global solo lo leen los administradores del
 * panel (las direcciones de los scripts no son secretas, pero la API no tiene por qué darlas):
 * aquí lo lee el servidor, sin cuenta, para el layout y /ads.txt.
 */
export const loadAdsSettings = unstable_cache(
  async (): Promise<AdsSettings> =>
    resolveAds(
      await (
        await getPayload({ config })
      ).findGlobal({
        slug: 'ads',
        depth: 0,
        overrideAccess: true,
      }),
    ),
  ['ads'],
  { tags: [ADS_TAG], revalidate: ADS_REVALIDATE },
)

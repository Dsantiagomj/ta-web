import { adsEnabled } from '@/lib/ads/ads'

import { panelOrigin } from './panel-host'

type Env = Record<string, string | undefined>

/**
 * Lo que impide arrancar el proceso (instrumentation.ts): una variable perdida que dejaría en
 * silencio una defensa. Railway no da por bueno un despliegue que no arranca, así que el
 * anterior sigue sirviendo.
 *
 * - En producción, con anuncios (ADS_ENABLED=1, src/lib/ads/ads.ts), el panel tiene que vivir en
 *   su host (PANEL_URL, src/lib/site/panel-host.ts). Sin él, la sesión del panel volvería al
 *   origen donde corren los scripts de las redes.
 */
export function assertSafeBoot(env: Env): void {
  if (env.NODE_ENV !== 'production' || !adsEnabled(env)) return
  if (panelOrigin(env)) return
  throw new Error(
    'ADS_ENABLED=1 en producción sin PANEL_URL (o con el mismo origen que el sitio): el panel tiene que tener su propio host cuando hay anuncios',
  )
}

// El arte de /metalogros que no sale del panel (scripts/build-metalogros-art.ts): el personaje de las
// zonas sin representante y los mapas de las que tienen su propio mundo.
import type { ImageAsset } from '@/components/ui/types'

import { ZONE_WORLDS } from './zone-places'

const file = (name: string) => `/img/metalogros/${name}`

/** Mientras Torre no les ponga representante en el panel. */
export const ZONE_FIGURES: Record<string, ImageAsset> = {
  'isla-de-nawidad': { src: file('figura-isla-de-nawidad.webp'), width: 368, height: 720 },
  'en-busca-y-captura': { src: file('figura-en-busca-y-captura.webp'), width: 583, height: 720 },
}

/** Lo que mide un portal: es redondo. */
export const PORTAL_SIZE = 256
export const portalArt = (anchor: string) => file(`portal-${anchor}.avif`)

/** Los dibujos que llenan el mapa al abrir la zona; varios van lado a lado. */
export const ownWorlds: Record<string, readonly string[]> = {
  ...Object.fromEntries(
    Object.entries(ZONE_WORLDS).map(([anchor, ids]) => [
      anchor,
      ids.map((id) => file(`mundo-${id}.avif`)),
    ]),
  ),
  almanax: ['/img/inicio/paisaje-santuario-1600.avif'],
}

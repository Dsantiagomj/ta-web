// Dónde cae un paso en el mapamundi del juego, por la zona que le puso Torre («Frigost II», «Niv. 115
// · Pandala»). Es un dibujo del equipo, no una guía: basta con la región.
import { fold } from '@/lib/text/fold'

/** Un punto en los píxeles del mapamundi (home/world/views.ts, WORLD). */
type Point = [x: number, y: number]

const ASTRUB: Point = [6830, 4250]

/** Lo que dice la zona y su sitio; gana la primera que casa. */
const REGIONS: readonly [RegExp, Point][] = [
  [/frigost/, [2100, 2600]],
  [/pandala/, [8050, 3500]],
  [/sufokia/, [7400, 6400]],
  [/moon/, [8770, 5400]],
  [/wabbit/, [8210, 4550]],
  [/valonia/, [8700, 1400]],
  [/otomai/, [2660, 5900]],
  [/sidimote/, [5100, 6100]],
  [/cania/, [5300, 3600]],
  [/amakna|malefico|bworks/, [6750, 5550]],
  // En el juego flota sobre Astrub.
  [/incarnam/, [6700, 3300]],
  [/alineamiento/, [4300, 2500]],
]

/** El sitio de un paso. Sin una región que conste en el mapa, Astrub: de ahí se sale a todo. */
export function stepPlace({ zone = '', name = '' }: { zone?: string; name?: string }): Point {
  for (const text of [zone, name].map(fold)) {
    const found = REGIONS.find(([region]) => region.test(text))
    if (found) return found[1]
  }
  return ASTRUB
}

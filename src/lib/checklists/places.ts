// Quién da una misión, dónde, y dónde está cada objetivo, listo para pintar en el servidor. Sin
// Payload ni React: se prueba con datos sueltos.
import type { Coordinates } from '@/lib/guides/coordinates'

import type { QuestDetail } from './details-url'

export interface QuestPlaces {
  /** El PNJ que la da. */
  npc?: string
  /** Dónde se empieza. */
  start?: Coordinates
  /** Uno por objetivo, en su orden: solo lo que cambia respecto al anterior. */
  objectives: { at?: Coordinates; area?: string }[]
}

const coordinates = (x: number | null, y: number | null): Coordinates | undefined =>
  x == null || y == null ? undefined : { x, y }

/**
 * Un objetivo en el mismo mapa que el anterior no repite sus coordenadas; ni en la misma subzona,
 * su nombre. Uno sin subzona la olvida: volver a la misma la vuelve a nombrar.
 */
export function questPlaces([npc, x, y, objectives]: QuestDetail): QuestPlaces {
  const start = coordinates(x, y)
  let map = start
  let area: string | null = null
  return {
    ...(npc && { npc }),
    ...(start && { start }),
    objectives: objectives.map(([, , ox, oy, subarea]) => {
      const here = coordinates(ox, oy)
      const moved = here && (here.x !== map?.x || here.y !== map?.y)
      const entered = subarea && subarea !== area
      map = here ?? map
      area = subarea
      return { ...(moved && { at: here }), ...(entered && { area: subarea }) }
    }),
  }
}

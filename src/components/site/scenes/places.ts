import {
  landscape,
  npc,
  placeArt,
  type SceneArt,
  temple,
  templePhone,
} from '@/components/home/scene-art'
import { LINEUP } from '@/components/home/lineup/cast'

import type { Section } from '../nav'

// El sitio del juego de cada escena de la cabecera (docs/agents/design/shell.md, Header): el
// mismo arte de la portada.

/** Los fondos de cada escena; el primero es el que se ve al abrirla. */
export const SCENE_PLACES: Record<string, SceneArt[]> = {
  misiones: [landscape('astrub')],
  dofus: [temple],
  // El de cada personaje del reparto: el fondo sigue al que se señala.
  checklists: LINEUP.map(({ place }) => landscape(place)),
  comunidad: [placeArt('feria')],
  almanax: [landscape('santuario')],
  novedades: [landscape('torre')],
  cuenta: [placeArt('paso-1')],
}

const thing = ({ src, size }: Section['icon']): SceneArt => ({ src, width: size, height: size })

/** La franja de una sección en el menú del móvil: su sitio y quién o qué sale en ella. */
export function stripArt({ key, icon }: Section): {
  place: SceneArt
  /** El sitio en un teléfono, si no es el mismo dibujo. */
  phone?: SceneArt
  who: SceneArt
} {
  if (key === 'misiones') return { place: landscape('astrub'), who: npc('fallanster') }
  if (key === 'checklists') return { place: landscape('otomai'), who: npc('otomai') }
  // La misma del hero de la portada, que ya está cargada. Con la grande, Chrome la pedía al cargar
  // la portada aunque el menú esté cerrado y la franja sea diferida.
  if (key === 'dofus') return { place: temple, phone: templePhone, who: thing(icon) }
  return { place: SCENE_PLACES[key]?.[0] ?? landscape('torre'), who: thing(icon) }
}

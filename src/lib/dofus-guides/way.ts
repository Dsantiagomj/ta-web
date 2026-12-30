// El camino de un Dofus dentro de sus misiones (DESIGN.md, Quest inside a Dofus path). La guía lo apunta en la
// pestaña (way-record.ts) y la misión que se abre desde ella lo lee: antes de pintar, para la barra y las
// migas (way-script.ts), y después para el final (quest-way.ts). Así las guías de misión, que son las
// mismas para todos, no llevan los caminos de todos los Dofus.

import { DOFUS_WAY_KEY } from '@/lib/browser-storage/dofus-keys'
import { jsonText, type StoredKey } from '@/lib/browser-storage/storage'

export interface WayQuest {
  /** Su fila en la guía: `m4`. */
  id: string
  /** Su parada: `p2`. */
  stop: string
  title: string
  /** Sus guías, sin dominio; ninguna si aún no tiene. */
  hrefs: string[]
  /** «Nivel 20», o lo que diga su fila. */
  meta: string
  /** Dónde empieza: su sitio en `scenes`. */
  scene?: number
  giver?: string
  /** Lo que marca con Premium (questMarkAttr). */
  marks?: string
}

export interface DofusWay {
  slug: string
  name: string
  color: string
  /** El huevo de la barra y el grande del final. */
  egg: string
  art: string
  /** Los paisajes, como `srcset`: el del Dofus y los de sus misiones. */
  place: string
  scenes: string[]
  /** Los puntos de la barra: sus logros o, con una sola parada, sus misiones. */
  stops: { id: string; name: string }[]
  quests: WayQuest[]
  /** Las guías de sus misiones previas. */
  before: string[]
}

/** Lo escribe esta misma web en esta pestaña: basta con ver que es un camino. */
function readWay(raw: unknown): DofusWay | null {
  const way = raw as DofusWay | null
  return typeof way?.slug === 'string' && Array.isArray(way.quests) && Array.isArray(way.stops)
    ? way
    : null
}

export const dofusWayKey: StoredKey<DofusWay | null> = {
  name: DOFUS_WAY_KEY,
  parse: jsonText(readWay),
  text: (way) => JSON.stringify(way),
}

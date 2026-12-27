// El refresco de los datos del juego solo crea y actualiza: lo que ya no llega se queda como
// estaba. Pero si no llega mucho de lo guardado, los datos nuevos están a medias o cambiaron
// de ID, y guardarlos llenaría la base de filas repetidas o vacías. Se mira antes de escribir.
import type { Payload } from 'payload'

import type { QuestData } from '../dofusdb/types'

/** Cómo se llama cada colección que se mira, y las filas nuevas de donde sale. */
const COLLECTIONS = {
  quests: ['misiones', 'quests'],
  items: ['objetos', 'items'],
  monsters: ['monstruos', 'monsters'],
  dungeons: ['mazmorras', 'dungeons'],
  subareas: ['subzonas', 'subAreas'],
  'achievement-categories': ['categorías de logros', 'achievementCategories'],
  achievements: ['logros', 'achievements'],
  npcs: ['PNJ', 'npcs'],
} as const
type Collection = keyof typeof COLLECTIONS

// Ankama quita algo de vez en cuando: entre la 3.7 y la 3.8 fueron 3 objetos y 1 PNJ.
const MAX_LOST_SHARE = 0.02
// En una colección pequeña, como las mazmorras, un 2 % serían 3 o 4 filas.
const ALWAYS_ALLOWED = 5

/** Cuántas filas guardadas de cada colección no traen los datos nuevos. */
export type LostRows = Record<Collection, number>

/**
 * Qué falta de lo guardado, si es demasiado; null si se puede seguir. Lo que ya faltaba en el
 * refresco anterior no cuenta: como nada se borra, lo que Ankama retira faltaría siempre y, con
 * los años, pararía todos los refrescos.
 */
export function lostRowsError(
  collection: Collection,
  stored: number,
  lost: number,
  lostBefore = 0,
): string | null {
  const allowed = Math.max(ALWAYS_ALLOWED, stored * MAX_LOST_SHARE)
  if (lost - lostBefore <= allowed) return null
  return `${COLLECTIONS[collection][0]}: faltan ${lost} de ${stored}`
}

/** Lo que faltaba en el último refresco que acabó; vacío si no hay o si no lo apuntó. */
async function lastLostRows(payload: Payload): Promise<Partial<LostRows>> {
  const { docs } = await payload.find({
    collection: 'game-data-refreshes',
    where: { status: { in: ['ok', 'partial'] } },
    sort: '-startedAt',
    limit: 1,
    depth: 0,
    overrideAccess: true,
  })
  const summary = docs[0]?.summary as { lost?: Partial<LostRows> } | null | undefined
  return summary?.lost ?? {}
}

/**
 * Lanza, antes de guardar nada, si los datos nuevos no traen mucho de lo que ya hay. Devuelve lo
 * que falta, para el resumen del refresco: el siguiente lo descuenta.
 */
export async function checkLostRows(payload: Payload, data: QuestData): Promise<LostRows> {
  const before = await lastLostRows(payload)
  const lost = {} as LostRows
  const errors: string[] = []
  for (const collection of Object.keys(COLLECTIONS) as Collection[]) {
    const { docs } = await payload.find({
      collection,
      select: { dofusId: true },
      pagination: false,
      depth: 0,
      overrideAccess: true,
    })
    const incoming = new Set((data[COLLECTIONS[collection][1]] ?? []).map((row) => row.id))
    lost[collection] = docs.filter((doc) => !incoming.has(doc.dofusId)).length
    const error = lostRowsError(collection, docs.length, lost[collection], before[collection])
    if (error) errors.push(error)
  }
  if (errors.length > 0) {
    throw new Error(
      `Los datos nuevos no traen parte de lo guardado (${errors.join('; ')}). No se guardó nada.`,
    )
  }
  return lost
}

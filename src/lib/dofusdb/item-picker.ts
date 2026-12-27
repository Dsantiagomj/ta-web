// Lo que el selector de objetos del panel pide al servidor: buscar en DofusDB cualquier objeto
// del juego y traerlo a la base cuando Torre lo elige. La base solo tenía los objetos que usan
// las misiones; con esto una guía o una checklist enlaza cualquiera. El trabajo de traerlo es el
// de la importación (game-items.ts): un objeto que ya está se reutiliza, nunca se duplica.
import type { Payload } from 'payload'

import type { DofusDbClient } from './client'
import { gameItems } from './game-items'
import { itemIconUrl } from '../dofusdude/images'
import type { FetchGameImages } from './game-images'
import { searchDofusDbItemsPage, type ItemSearchResult } from './item-search'

/** Un resultado del selector: lo de DofusDB, y si el objeto ya está en la base, su ID en Payload. */
export interface PickerItem extends ItemSearchResult {
  /** El ID del objeto en la colección `items`, o null si aún no se ha traído. */
  id: number | null
  /** El icono: el de Media si el objeto ya lo tiene; si no, el de dofusdude (solo el panel lo pide). */
  iconUrl: string | null
}

/** Lo que responde la búsqueda del selector; `more`: quizá falte alguno, que Torre afine. */
export interface PickerSearch {
  items: PickerItem[]
  more: boolean
}

/** Lo que busca Torre, con el estado de cada objeto en la base. */
export async function searchItemsForPicker(
  payload: Payload,
  client: DofusDbClient,
  query: string,
): Promise<PickerSearch> {
  const { items: found, more } = await searchDofusDbItemsPage(client, query)
  if (found.length === 0) return { items: [], more }
  const { docs } = await payload.find({
    collection: 'items',
    where: { dofusId: { in: found.map((item) => item.dofusId) } },
    pagination: false,
    depth: 1,
    overrideAccess: true,
  })
  const stored = new Map(docs.map((doc) => [doc.dofusId, doc]))
  const items = found.map((item) => {
    const doc = stored.get(item.dofusId)
    const image = typeof doc?.image === 'object' ? doc.image : null
    const remote = item.iconId == null ? null : itemIconUrl(item.iconId)
    return { ...item, id: doc?.id ?? null, iconUrl: image?.url ?? remote }
  })
  return { items, more }
}

/** El objeto ya guardado en la base: su ID en Payload y su nombre. */
export interface ImportedItem {
  id: number
  dofusId: number
  name: string
}

/**
 * Trae el objeto de DofusDB a la base, con su icono en Media, y devuelve su ID en Payload; null
 * si DofusDB no lo conoce. Si ya estaba, no se toca más que su icono si le faltaba.
 */
export async function importPickedItem(
  payload: Payload,
  dofusId: number,
  deps: { client: DofusDbClient; fetchImages?: FetchGameImages; log?: (message: string) => void },
): Promise<ImportedItem | null> {
  const id = await gameItems(payload, deps).ensureItem(dofusId)
  if (id === null) return null
  const doc = await payload.findByID({
    collection: 'items',
    id,
    depth: 0,
    overrideAccess: true,
  })
  return { id, dofusId, name: doc.name }
}

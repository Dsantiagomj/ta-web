// Los objetos del juego que piden las checklists y el selector del panel. El refresco guarda el
// catálogo entero, pero solo trae los iconos que pinta alguna página: el de un objeto recién
// elegido se trae aquí, una vez.
import type { PostgresAdapter } from '@payloadcms/db-postgres'
import type { Payload } from 'payload'

import type { Item } from '../../payload-types'
import { gameImageImporter, type FetchGameImages } from '../dofusdb/game-images'
import { fetchRenderFromDofusDb } from '../dofusdb/refresh-npcs'
import { itemIcons } from '../dofusdude/images'
import { needKey } from '../guides/need-notes'
import { sameItem, singularForms } from './item-match'
import { itemIdsByNameKey } from './name-key'

export interface GameItemsOptions {
  /** De dónde sale el icono; por defecto, de la API de dofusdude. */
  fetchImages?: FetchGameImages
  log?: (message: string) => void
  /** En seco busca sin escribir: un objeto sin icono se queda sin él. */
  dryRun?: boolean
}

export function gameItems(payload: Payload, options: GameItemsOptions = {}) {
  const images = gameImageImporter(payload, {
    fetchImages: options.fetchImages ?? itemIcons(fetchRenderFromDofusDb),
    log: options.log,
  })
  // Una promesa por objeto y por nombre: dos filas con el mismo no lo buscan dos veces.
  const byDofusId = new Map<number, Promise<number | null>>()
  const byName = new Map<string, Promise<number | null>>()

  /** Pone al objeto su icono si le falta y devuelve su ID en Payload. */
  async function withIcon(item: Item): Promise<number> {
    if (item.image || item.iconId == null || options.dryRun) return item.id
    const icons = await images.media('item', new Map([[item.iconId, item.name]]))
    const image = icons.get(item.iconId)
    if (image === undefined) return item.id
    await payload.update({
      collection: 'items',
      id: item.id,
      data: { image },
      depth: 0,
      overrideAccess: true,
    })
    options.log?.(`Icono del objeto añadido: ${item.name} (${item.iconId})`)
    return item.id
  }

  /** El ID en Payload del objeto con ese ID del juego, con su icono; null si no existe. */
  function ensureItem(dofusId: number): Promise<number | null> {
    const known = byDofusId.get(dofusId)
    if (known) return known
    const pending = (async () => {
      const { docs } = await payload.find({
        collection: 'items',
        where: { dofusId: { equals: dofusId } },
        limit: 1,
        depth: 0,
        overrideAccess: true,
      })
      return docs[0] ? withIcon(docs[0]) : null
    })()
    byDofusId.set(dofusId, pending)
    return pending
  }

  /** Los objetos que se llaman como alguno de los nombres, sin mirar mayúsculas ni tildes. */
  async function named(names: string[]): Promise<Item[]> {
    const { drizzle } = payload.db as unknown as PostgresAdapter
    const { rows } = await drizzle.execute<{ id: number }>(itemIdsByNameKey(names.map(needKey)))
    if (rows.length === 0) return []
    const { docs } = await payload.find({
      collection: 'items',
      where: { id: { in: rows.map((row) => row.id) } },
      pagination: false,
      depth: 0,
      overrideAccess: true,
    })
    return docs
  }

  /**
   * El ID en Payload del objeto que se llama así: el del nombre exacto; si no, sin mirar
   * mayúsculas ni tildes (Torre escribe «Piel de Rojiva»), y si no, en singular («Bananaranjas»
   * → «Bananaranja»). Null si ninguno casa o si casan varios objetos distintos.
   */
  function findItem(name: string): Promise<number | null> {
    const wanted = name.trim()
    const known = byName.get(wanted)
    if (known) return known
    const pending = (async () => {
      if (!needKey(wanted)) return null
      let found = await named([wanted])
      const exact = found.filter((item) => item.name === wanted)
      if (exact.length > 0) found = exact
      const forms = singularForms(wanted)
      if (found.length === 0 && forms.length > 0) found = await named(forms)
      if (found.length === 0) return null
      const item = sameItem(found)
      if (!item) {
        options.log?.(`Varios objetos distintos casan con «${wanted}»: no se adivina`)
        return null
      }
      return withIcon(item)
    })()
    byName.set(wanted, pending)
    return pending
  }

  return { ensureItem, findItem }
}

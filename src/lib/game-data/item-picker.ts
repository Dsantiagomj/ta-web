// Lo que el selector de objetos del panel pide al servidor: buscar en el catálogo del juego, que
// el refresco guarda entero, y traer el icono del que elige Torre.
import { sql, type PostgresAdapter } from '@payloadcms/db-postgres'
import type { Payload } from 'payload'

import { itemIconUrl } from '../dofusdude/images'
import { needKey } from '../guides/need-notes'
import { MIN_ITEM_SEARCH_LETTERS } from '../admin/item-picker'
import { gameItems, type GameItemsOptions } from './game-items'
import { nameKey } from './name-key'

/** Cuántos objetos salen como mucho. */
export const ITEM_SEARCH_LIMIT = 20

/** Un objeto del catálogo como lo enseña el selector. */
export interface PickerItem {
  /** Su ID en Payload. */
  id: number
  name: string
  level: number | null
  /** Qué es: «Piel», «Sombrero». */
  type: string | null
  /** El icono: el de Media si ya lo tiene; si no, el de dofusdude (solo el panel lo pide). */
  iconUrl: string | null
}

/** Lo que responde la búsqueda; `more`: hay más de los que salen, que Torre afine. */
export interface PickerSearch {
  items: PickerItem[]
  more: boolean
}

/**
 * Los objetos cuyo nombre contiene todas las palabras de la búsqueda, sin mirar mayúsculas ni
 * tildes: el nombre exacto primero, luego los que empiezan así, los que lo llevan al principio
 * de una palabra y el resto, cada grupo por orden alfabético.
 */
export async function searchItemsForPicker(payload: Payload, query: string): Promise<PickerSearch> {
  // Solo letras, números y espacios: en un LIKE no hay nada que escapar.
  const wanted = needKey(query)
  if (wanted.replaceAll(' ', '').length < MIN_ITEM_SEARCH_LETTERS) return { items: [], more: false }
  const contains = wanted.split(' ').map((word) => sql`"key" LIKE ${`%${word}%`}`)
  const { drizzle } = payload.db as unknown as PostgresAdapter
  const { rows } = await drizzle.execute<{ id: number }>(sql`
    SELECT "id" FROM (
      SELECT "_parent_id" AS "id", ${nameKey(sql.identifier('name'))} AS "key" FROM "items_locales"
    ) AS "names"
    WHERE ${sql.join(contains, sql` AND `)}
    ORDER BY CASE
      WHEN "key" = ${wanted} THEN 0
      WHEN "key" LIKE ${`${wanted}%`} THEN 1
      WHEN "key" LIKE ${`% ${wanted}%`} THEN 2
      ELSE 3
    END, "key", "id"
    LIMIT ${ITEM_SEARCH_LIMIT + 1}
  `)
  const ids = rows.slice(0, ITEM_SEARCH_LIMIT).map((row) => row.id)
  if (ids.length === 0) return { items: [], more: false }
  const { docs } = await payload.find({
    collection: 'items',
    where: { id: { in: ids } },
    pagination: false,
    depth: 1,
    overrideAccess: true,
  })
  const byId = new Map(docs.map((doc) => [doc.id, doc]))
  const items = ids.flatMap((id) => {
    const doc = byId.get(id)
    if (!doc) return []
    const stored = typeof doc.image === 'object' ? doc.image?.url : null
    const remote = doc.iconId == null ? null : itemIconUrl(doc.iconId)
    return [
      {
        id,
        name: doc.name,
        level: doc.level ?? null,
        type: doc.typeName ?? null,
        iconUrl: stored ?? remote,
      },
    ]
  })
  return { items, more: rows.length > ITEM_SEARCH_LIMIT }
}

/** El objeto elegido. */
export interface PickedItem {
  id: number
  name: string
}

/** El objeto que elige Torre, con su icono en Media; null si no existe. */
export async function pickItem(
  payload: Payload,
  id: number,
  options?: GameItemsOptions,
): Promise<PickedItem | null> {
  const { docs } = await payload.find({
    collection: 'items',
    where: { id: { equals: id } },
    limit: 1,
    depth: 0,
    overrideAccess: true,
  })
  const [item] = docs
  if (!item) return null
  await gameItems(payload, options).ensureItem(item.dofusId)
  return { id, name: item.name }
}

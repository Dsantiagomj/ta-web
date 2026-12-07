// La búsqueda de objetos en DofusDB para el panel: por el nombre en español, sin mirar
// mayúsculas ni tildes. Torre enlaza cualquier objeto del juego, no solo los que piden las
// misiones (la base solo tiene esos, ver game-items.ts).
import { DOFUSDB_PAGE_SIZE, type DofusDbClient } from './client'
import { fold } from './fold'
import { itemContainsPattern, itemNamePattern } from './item-match'
import { spanish } from './localized'
import type { RawItem } from './types'

/** Con menos letras DofusDB devuelve filas al azar: no se pregunta. */
export const MIN_ITEM_SEARCH_LETTERS = 3
/** Cuántos objetos salen como mucho. */
export const ITEM_SEARCH_LIMIT = 20

const ITEM_FIELDS = ['id', 'name', 'level', 'typeId', 'iconId', 'type']

/** Un objeto de DofusDB como lo enseña el selector del panel. */
export interface ItemSearchResult {
  dofusId: number
  name: string
  level: number | null
  /** Qué es: «Piel», «Sombrero»; null si DofusDB no lo dice. */
  type: string | null
  iconId: number | null
}

/** Cuánto se parece el nombre a la búsqueda: 0 es el mismo, 3 solo la contiene. */
function rank(name: string, query: string): number {
  if (name === query) return 0
  if (name.startsWith(query)) return 1
  return name.includes(` ${query}`) ? 2 : 3
}

/** Lo que encontró la búsqueda y si DofusDB llegó con la página llena (quizá falte alguno). */
export interface ItemSearchPage {
  items: ItemSearchResult[]
  more: boolean
}

/**
 * Los objetos de DofusDB cuyo nombre en español contiene todas las palabras de la búsqueda,
 * el nombre exacto primero, luego los que empiezan así y luego el resto por orden alfabético.
 * DofusDB da una sola página de 50 filas sin orden: filtra por todas las palabras, el nombre
 * exacto se pide aparte, y `more` dice si la página llegó llena, para pedir a Torre que afine.
 */
export async function searchDofusDbItemsPage(
  client: DofusDbClient,
  query: string,
  limit: number = ITEM_SEARCH_LIMIT,
): Promise<ItemSearchPage> {
  const words = fold(query).split(' ').filter(Boolean)
  const wanted = words.join(' ')
  if (wanted.replace(/ /g, '').length < MIN_ITEM_SEARCH_LETTERS) return { items: [], more: false }

  const ask = (pattern: string) =>
    client.fetchWhere<RawItem>(
      'items',
      { 'name.es[$regex]': pattern, 'name.es[$options]': 'i' },
      { select: ITEM_FIELDS },
    )
  const [exact, contains] = await Promise.all([
    ask(itemNamePattern(query.trim())),
    ask(itemContainsPattern(query)),
  ])

  const seen = new Set<number>()
  const found: { result: ItemSearchResult; folded: string }[] = []
  for (const raw of [...exact, ...contains]) {
    const name = spanish(raw.name)
    if (!name || seen.has(raw.id)) continue
    const folded = fold(name)
    if (!words.every((word) => folded.includes(word))) continue
    seen.add(raw.id)
    found.push({
      folded,
      result: {
        dofusId: raw.id,
        name,
        level: raw.level ?? null,
        type: spanish(raw.type?.name) ?? null,
        iconId: raw.iconId ?? null,
      },
    })
  }

  const items = found
    .sort(
      (a, b) =>
        rank(a.folded, wanted) - rank(b.folded, wanted) ||
        a.result.name.localeCompare(b.result.name, 'es'),
    )
    .slice(0, limit)
    .map(({ result }) => result)
  return { items, more: contains.length >= DOFUSDB_PAGE_SIZE }
}

/** searchDofusDbItemsPage sin el aviso: solo los objetos. */
export async function searchDofusDbItems(
  client: DofusDbClient,
  query: string,
  limit: number = ITEM_SEARCH_LIMIT,
): Promise<ItemSearchResult[]> {
  return (await searchDofusDbItemsPage(client, query, limit)).items
}

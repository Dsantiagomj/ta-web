import type { Endpoint } from 'payload'

import { itemPickerStrings } from '../lib/admin/item-picker-strings'
import {
  pickItem,
  searchItemsForPicker,
  type PickedItem,
  type PickerSearch,
} from '../lib/game-data/item-picker'

// El selector de objetos del panel, sobre el catálogo del juego que guarda el refresco.
//   GET  /api/game-items/search?q=   los objetos con ese nombre (los 20 primeros) y `more` si hay
//                                    más.
//   POST /api/game-items/pick        { id }: trae a Media el icono del objeto, si no lo tenía.
// Solo para una cuenta del panel. Sin caché.

const t = itemPickerStrings.errors
/** Un nombre de objeto no pasa de unos 60 caracteres; el tope evita consultas desmesuradas. */
const MAX_QUERY_LENGTH = 80
/** El tope de un `integer` de Postgres: un ID mayor haría fallar la consulta. */
const MAX_ID = 2_147_483_647

function json(body: unknown, status: number): Response {
  return Response.json(body, { status, headers: { 'Cache-Control': 'no-store' } })
}

export async function itemSearchResponse({
  user,
  query,
  search,
  onError,
}: {
  user: unknown
  query: unknown
  search: (query: string) => Promise<PickerSearch>
  onError?: (error: unknown) => void
}): Promise<Response> {
  if (!user) return json({ error: t.signIn }, 401)
  if (typeof query !== 'string' || query.length > MAX_QUERY_LENGTH) {
    return json({ error: t.invalid }, 400)
  }
  try {
    return json(await search(query), 200)
  } catch (error) {
    onError?.(error)
    return json({ error: t.searchFailed }, 500)
  }
}

/** El ID del cuerpo: un entero positivo y razonable; otra cosa, null. */
function requestedId(body: unknown): number | null {
  const value = (body as { id?: unknown } | null | undefined)?.id
  return typeof value === 'number' && Number.isInteger(value) && value > 0 && value <= MAX_ID
    ? value
    : null
}

export async function itemPickResponse({
  user,
  body,
  pick,
  onError,
}: {
  user: unknown
  body: unknown
  pick: (id: number) => Promise<PickedItem | null>
  onError?: (error: unknown) => void
}): Promise<Response> {
  if (!user) return json({ error: t.signIn }, 401)
  const id = requestedId(body)
  if (id === null) return json({ error: t.invalid }, 400)
  try {
    const item = await pick(id)
    return item ? json(item, 200) : json({ error: t.notFound }, 404)
  } catch (error) {
    onError?.(error)
    return json({ error: t.pickFailed }, 500)
  }
}

export const gameItemSearchEndpoint: Endpoint = {
  path: '/game-items/search',
  method: 'get',
  handler: (req) =>
    itemSearchResponse({
      user: req.user,
      query: req.searchParams.get('q'),
      search: (query) => searchItemsForPicker(req.payload, query),
      onError: (error) => req.payload.logger.error({ err: error }, 'Búsqueda de objetos'),
    }),
}

export const gameItemPickEndpoint: Endpoint = {
  path: '/game-items/pick',
  method: 'post',
  handler: async (req) =>
    itemPickResponse({
      user: req.user,
      body: await req.json?.().catch(() => null),
      pick: (id) => pickItem(req.payload, id),
      onError: (error) => req.payload.logger.error({ err: error }, 'Elegir un objeto'),
    }),
}

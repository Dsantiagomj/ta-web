import type { Endpoint } from 'payload'

import { itemPickerStrings } from '../lib/admin/item-picker-strings'
import { createDofusDbClient } from '../lib/dofusdb/client'
import {
  importPickedItem,
  searchItemsForPicker,
  type ImportedItem,
  type PickerSearch,
} from '../lib/dofusdb/item-picker'

// El selector de objetos del panel: buscar en DofusDB cualquier objeto del juego y traerlo a la
// base cuando Torre lo elige (la colección `items` solo tenía los que usan las misiones).
//   GET  /api/dofusdb-items/search?q=   los objetos de DofusDB con ese nombre (los 20 primeros) y
//                                       `more` si DofusDB llegó con la página llena.
//   POST /api/dofusdb-items/import      { dofusId }: lo guarda con su icono y responde con su ID.
// Solo para una cuenta del panel. Sin caché: es lo que DofusDB dice ahora.

const t = itemPickerStrings.errors
/** Un nombre de objeto no pasa de unos 60 caracteres; el tope evita consultas desmesuradas. */
const MAX_QUERY_LENGTH = 80
/** Los IDs de DofusDB son de cinco o seis cifras; el tope descarta lo absurdo antes de preguntar. */
const MAX_DOFUS_ID = 99_999_999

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
    return json(await search(query.trim()), 200)
  } catch (error) {
    onError?.(error)
    return json({ error: t.dofusDbDown }, 502)
  }
}

/** El ID de DofusDB del cuerpo: un entero positivo y razonable; otra cosa, null. */
function requestedDofusId(body: unknown): number | null {
  const value = (body as { dofusId?: unknown } | null | undefined)?.dofusId
  return typeof value === 'number' && Number.isInteger(value) && value > 0 && value <= MAX_DOFUS_ID
    ? value
    : null
}

export async function itemImportResponse({
  user,
  body,
  importItem,
  onError,
}: {
  user: unknown
  body: unknown
  importItem: (dofusId: number) => Promise<ImportedItem | null>
  onError?: (error: unknown) => void
}): Promise<Response> {
  if (!user) return json({ error: t.signIn }, 401)
  const dofusId = requestedDofusId(body)
  if (dofusId === null) return json({ error: t.invalid }, 400)
  try {
    const item = await importItem(dofusId)
    return item ? json(item, 200) : json({ error: t.notFound }, 404)
  } catch (error) {
    onError?.(error)
    return json({ error: t.importFailed }, 502)
  }
}

export const dofusDbItemSearchEndpoint: Endpoint = {
  path: '/dofusdb-items/search',
  method: 'get',
  handler: (req) =>
    itemSearchResponse({
      user: req.user,
      query: req.searchParams.get('q'),
      search: (query) => searchItemsForPicker(req.payload, createDofusDbClient(), query),
      onError: (error) =>
        req.payload.logger.error({ err: error }, 'Búsqueda de objetos de DofusDB'),
    }),
}

export const dofusDbItemImportEndpoint: Endpoint = {
  path: '/dofusdb-items/import',
  method: 'post',
  handler: async (req) =>
    itemImportResponse({
      user: req.user,
      body: await req.json?.().catch(() => null),
      importItem: (dofusId) =>
        importPickedItem(req.payload, dofusId, { client: createDofusDbClient() }),
      onError: (error) => req.payload.logger.error({ err: error }, 'Importar un objeto de DofusDB'),
    }),
}

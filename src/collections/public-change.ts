import { isDeepStrictEqual } from 'node:util'

import type {
  CollectionAfterChangeHook,
  CollectionAfterDeleteHook,
  CollectionBeforeChangeHook,
  CollectionSlug,
  PayloadRequest,
} from 'payload'

// Qué cambió para un visitante al guardar una página con borradores (AGENTS.md, Revalidate on
// publish). Lo publicado es la fila de la colección, no la última versión: guardar un borrador
// (y cada autoguardado) solo escribe versiones, y el previousDoc de Payload es la última
// versión, que puede ser un borrador con el mismo contenido que se publica. Por eso se compara
// la fila leída antes de guardar con la de después.
//
// - none: lo publicado no cambió (un borrador, o una página que nunca se publicó): no caduca nada.
// - own: lo publicado cambió solo en campos que enseña su propia página: caduca esa página.
// - all: se publicó, se despublicó o cambió un campo que leen otras páginas (el menú, la
//   búsqueda, las migas, las tarjetas): caduca como siempre, todo lo de la colección.

export type PublicChange = 'none' | 'own' | 'all'

type Row = Record<string, unknown>

/** Cambian en cada guardado y ninguna página los enseña. */
const IGNORED = new Set(['updatedAt', 'createdAt'])

const isRow = (value: unknown): value is Row =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

/**
 * Las claves de primer nivel que cambian; de los grupos indicados, las de dentro como
 * `grupo.clave`, para que un grupo pueda tener campos propios y compartidos.
 */
export function changedPaths(before: Row, after: Row, groups: readonly string[]): string[] {
  const changed: string[] = []
  for (const key of new Set([...Object.keys(before), ...Object.keys(after)])) {
    if (IGNORED.has(key) || isDeepStrictEqual(before[key], after[key])) continue
    const [a, b] = [before[key], after[key]]
    if (groups.includes(key) && (isRow(a) || isRow(b))) {
      const inner = changedPaths(isRow(a) ? a : {}, isRow(b) ? b : {}, [])
      changed.push(...inner.map((path) => `${key}.${path}`))
    } else changed.push(key)
  }
  return changed
}

const published = (row: Row | null | undefined) => (row?._status === 'published' ? row : null)

/**
 * Qué cambió para un visitante entre la fila de antes y la de después. Un campo que no está en
 * ownOnly cuenta como compartido: un campo nuevo caduca todo hasta que alguien lo marque como
 * propio, nunca deja una página vieja.
 */
export function publicChange(
  before: Row | null | undefined,
  after: Row | null | undefined,
  ownOnly: readonly string[],
  groups: readonly string[],
  shared?: (row: Row) => unknown,
): PublicChange {
  const [was, is] = [published(before), published(after)]
  if (!was && !is) return 'none'
  if (!was || !is) return 'all'
  const changed = changedPaths(was, is, groups)
  if (changed.length === 0) return 'none'
  if (!changed.every((path) => ownOnly.includes(path))) return 'all'
  return shared && !isDeepStrictEqual(shared(was), shared(is)) ? 'all' : 'own'
}

export interface PublicRevalidationOptions {
  /** Los campos (o `grupo.campo`) que solo enseña la página del propio documento. */
  ownOnly?: readonly string[]
  /**
   * Lo que otras páginas sacan de un campo propio (la primera imagen del cuerpo de una guía, en
   * la tarjeta de la misión siguiente): si cambia, el cambio caduca todo.
   */
  shared?: (row: Row) => unknown
  /** Caduca solo la página de este slug (y lo que lee los mismos campos). */
  own?: (slug: string) => void
  /** Caduca todo lo de la colección, como hasta ahora. */
  all: () => void
}

const contextKey = (collection: CollectionSlug, id: number | string) =>
  `publicRow:${collection}:${id}`

async function readRow(req: PayloadRequest, collection: CollectionSlug, id: number | string) {
  return (await req.payload.db.findOne<Row & { id: number | string }>({
    collection,
    where: { id: { equals: id } },
    req,
  })) as Row | null
}

/**
 * Los hooks que caducan la caché según lo que cambió para un visitante: beforeChange lee la
 * fila publicada, afterChange la compara con la nueva y afterDelete mira si lo borrado estaba
 * publicado.
 */
export function publicRevalidation(
  collection: CollectionSlug,
  { ownOnly = [], shared, own, all }: PublicRevalidationOptions,
): {
  beforeChange: CollectionBeforeChangeHook
  afterChange: CollectionAfterChangeHook
  afterDelete: CollectionAfterDeleteHook
} {
  const groups = [
    ...new Set(ownOnly.filter((path) => path.includes('.')).map((path) => path.split('.')[0])),
  ]
  return {
    beforeChange: async ({ data, operation, originalDoc, req }) => {
      if (operation === 'update' && originalDoc?.id !== undefined) {
        req.context[contextKey(collection, originalDoc.id)] = await readRow(
          req,
          collection,
          originalDoc.id,
        )
      }
      return data
    },
    afterChange: async ({ doc, operation, req }) => {
      const key = contextKey(collection, doc.id)
      const before = operation === 'update' ? (req.context[key] as Row | null | undefined) : null
      delete req.context[key]
      const after = await readRow(req, collection, doc.id)
      const change = publicChange(before, after, own ? ownOnly : [], groups, shared)
      if (change === 'all') all()
      else if (change === 'own' && own && typeof after?.slug === 'string') own(after.slug)
      return doc
    },
    afterDelete: ({ doc }) => {
      if (published(doc)) all()
      return doc
    },
  }
}

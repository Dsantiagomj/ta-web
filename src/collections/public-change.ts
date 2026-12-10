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
// - shared: se publicó, se despublicó, se borró o cambió un campo que leen otras páginas: la
//   colección busca qué páginas lo enseñan y caduca esas (src/collections/revalidate-guides.ts).

export type Row = Record<string, unknown>

/** El camino que marca un cambio en lo que otra página saca de un campo propio (derived). */
export const DERIVED_PATH = '(derived)'

export type PublicChange = { kind: 'none' } | { kind: 'own' } | { kind: 'shared'; paths: string[] }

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
 * ownOnly cuenta como compartido: un campo nuevo busca a quien lo enseña hasta que alguien lo
 * marque como propio, nunca deja una página vieja. Publicar o despublicar es un cambio de
 * `_status`.
 */
export function publicChange(
  before: Row | null | undefined,
  after: Row | null | undefined,
  ownOnly: readonly string[],
  groups: readonly string[],
  derived?: (row: Row) => unknown,
): PublicChange {
  const [was, is] = [published(before), published(after)]
  if (!was && !is) return { kind: 'none' }
  if (!was || !is) return { kind: 'shared', paths: ['_status'] }
  const paths = changedPaths(was, is, groups)
  if (paths.length === 0) return { kind: 'none' }
  if (!paths.every((path) => ownOnly.includes(path))) return { kind: 'shared', paths }
  return derived && !isDeepStrictEqual(derived(was), derived(is))
    ? { kind: 'shared', paths: [...paths, DERIVED_PATH] }
    : { kind: 'own' }
}

/** Un cambio que leen otras páginas: las filas publicadas de antes y de después (o null). */
export interface SharedChange {
  before: Row | null
  after: Row | null
  /** Los campos que cambiaron (`_status` al publicar, despublicar o borrar). */
  paths: string[]
  req: PayloadRequest
}

export interface PublicRevalidationOptions {
  /** Los campos (o `grupo.campo`) que solo enseña la página del propio documento. */
  ownOnly?: readonly string[]
  /**
   * Lo que otras páginas sacan de un campo propio (la primera imagen del cuerpo de una guía, en
   * la tarjeta de la misión siguiente): si cambia, el cambio es compartido.
   */
  derived?: (row: Row) => unknown
  /** Caduca solo la página de este slug (y lo que lee los mismos campos). */
  own?: (slug: string) => void
  /** Caduca las páginas que enseñan el documento, que busca con req. */
  shared: (change: SharedChange) => void | Promise<void>
  /** Si la búsqueda falla: caduca todo lo de la colección, como antes. */
  fallback: () => void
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
  { ownOnly = [], derived, own, shared, fallback }: PublicRevalidationOptions,
): {
  beforeChange: CollectionBeforeChangeHook
  afterChange: CollectionAfterChangeHook
  afterDelete: CollectionAfterDeleteHook
} {
  const groups = [
    ...new Set(ownOnly.filter((path) => path.includes('.')).map((path) => path.split('.')[0])),
  ]
  // Una búsqueda que falla nunca impide guardar: caduca todo, como antes, y lo apunta.
  const runShared = async (change: SharedChange) => {
    try {
      await shared(change)
    } catch (error) {
      change.req.payload.logger.error({ err: error, collection }, 'cache dependents lookup failed')
      fallback()
    }
  }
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
      const change = publicChange(before, after, own ? ownOnly : [], groups, derived)
      if (change.kind === 'own' && own && typeof after?.slug === 'string') own(after.slug)
      else if (change.kind === 'shared') {
        await runShared({
          before: published(before),
          after: published(after),
          paths: change.paths,
          req,
        })
      }
      return doc
    },
    afterDelete: async ({ doc, req }) => {
      if (published(doc)) {
        await runShared({ before: doc as Row, after: null, paths: ['_status'], req })
      }
      return doc
    },
  }
}

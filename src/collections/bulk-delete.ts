import {
  combineQueries,
  executeAccess,
  type CollectionBeforeOperationHook,
  type PayloadRequest,
  type Where,
} from 'payload'

// Borrar en lote una página y las que tiene dentro. Payload borra a la vez los documentos de la
// selección y le pasa al hook de cada uno solo su id: el de la página de arriba (delete-guard.ts)
// ve todavía las de dentro. Lo que se va a borrar se decide antes, una vez por operación.

const CONTEXT_KEY = 'pagesDeletedTogether'

/** Lo que tarda en caducar el bloqueo de un documento abierto, si la colección no dice otra cosa. */
const LOCK_SECONDS = 300

type Id = number | string

interface Inside {
  child: Id
  parent: Id
}

/** Las páginas que borra la operación en marcha; ninguna si se borra una sola. */
export function pagesDeletedTogether(req: PayloadRequest): Id[] {
  return (req.context[CONTEXT_KEY] as Id[] | undefined) ?? []
}

/**
 * De la selección, lo que se puede borrar sin dejar nada suelto: fuera las bloqueadas, las que
 * tienen dentro una que se queda, y así hacia arriba.
 */
export function removableTogether(selected: Id[], inside: Inside[], locked: Id[] = []): Id[] {
  const removable = new Set(selected)
  for (const id of locked) removable.delete(id)
  let changed = true
  while (changed) {
    changed = false
    for (const { child, parent } of inside) {
      if (!removable.has(child) && removable.delete(parent)) changed = true
    }
  }
  return [...removable]
}

/** Qué páginas van dentro de estas, en lo publicado o en su último borrador. */
async function pagesInside(parents: Id[], req: PayloadRequest): Promise<Inside[]> {
  const uses: Where = { parent: { in: parents } }
  const found = await Promise.all(
    [false, true].map((draft) =>
      req.payload.find({
        collection: 'pages',
        // La fila de una sin publicar guarda lo que tenía al crearse (delete-guard.ts).
        where: draft ? uses : { and: [uses, { _status: { not_equals: 'draft' } }] },
        draft,
        depth: 0,
        pagination: false,
        select: { parent: true },
        overrideAccess: true,
        req,
      }),
    ),
  )
  return found.flatMap(({ docs }) =>
    docs.flatMap(({ id, parent }) =>
      parent == null
        ? []
        : [{ child: id, parent: typeof parent === 'object' ? parent.id : parent }],
    ),
  )
}

/** Las que otra persona tiene abiertas: Payload no las borra, y no se lo dice a las demás. */
async function pagesOpenElsewhere(
  ids: Id[],
  lockDocuments: false | { duration: number } | undefined,
  req: PayloadRequest,
): Promise<Id[]> {
  if (lockDocuments === false) return []
  const since = Date.now() - (lockDocuments?.duration ?? LOCK_SECONDS) * 1000
  const { docs } = await req.payload.find({
    collection: 'payload-locked-documents',
    where: {
      and: [
        { 'document.relationTo': { equals: 'pages' } },
        { 'document.value': { in: ids } },
        { updatedAt: { greater_than_equal: new Date(since).toISOString() } },
      ],
    },
    depth: 0,
    pagination: false,
    overrideAccess: true,
    req,
  })
  return docs.flatMap(({ document, user }) => {
    if (document?.relationTo !== 'pages' || user.value === req.user?.id) return []
    return [typeof document.value === 'object' ? document.value.id : document.value]
  })
}

/** Antes de un borrado de páginas: apunta cuáles se van juntas. Un borrado suelto no apunta nada. */
export const planPagesDelete: CollectionBeforeOperationHook = async ({
  args,
  collection,
  operation,
  overrideAccess,
  req,
}) => {
  if (operation !== 'delete') return args
  delete req.context[CONTEXT_KEY]
  const { overrideLock = true, where } = args as { overrideLock?: boolean; where?: Where }
  if (!where) return args

  // Como lo elige Payload: lo que la cuenta no puede borrar no entra.
  const access = overrideAccess ? true : await executeAccess({ req }, collection.access.delete)
  const { docs } = await req.payload.find({
    collection: 'pages',
    where: combineQueries(where, access),
    depth: 0,
    pagination: false,
    select: {},
    overrideAccess: true,
    req,
  })
  const selected = docs.map(({ id }) => id)
  if (selected.length < 2) return args
  const inside = await pagesInside(selected, req)
  if (inside.length === 0) return args
  const locked = overrideLock
    ? []
    : await pagesOpenElsewhere(selected, collection.lockDocuments, req)
  req.context[CONTEXT_KEY] = removableTogether(selected, inside, locked)
  return args
}

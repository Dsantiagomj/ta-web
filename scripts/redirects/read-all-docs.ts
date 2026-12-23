// La lectura de una colección entera para build-stub-redirects.ts, página a página. La API REST
// corta cada página al tope de la colección y contesta 200 (src/collections/rest-limits.ts), así
// que una sola respuesta puede ser parcial sin decirlo: aquí se recorren todas y se comprueba
// que lo leído es todo lo que hay (`totalDocs`). Si no, lanza: un mapa a medias quitaría
// redirecciones que sí valen.

export type Doc = Record<string, unknown>

/** Una página de una colección, como la dan la API REST y el local API de Payload. */
export interface DocsPage {
  docs: Doc[]
  totalDocs: number
  hasNextPage: boolean
}

/** Lee una página; la primera es la 1. El orden tiene que ser fijo de una página a otra. */
export type ReadPage = (page: number) => Promise<DocsPage>

/** Lo que se pide por página; la API puede dar menos, según su tope. */
const PAGE_SIZE = 100

/** Todos los documentos de una colección, o un error si no están todos. */
export async function readAllDocs(collection: string, readPage: ReadPage): Promise<Doc[]> {
  const found = new Map<unknown, Doc>()
  let total: number | undefined
  for (let page = 1; ; page++) {
    const { docs, totalDocs, hasNextPage } = await readPage(page)
    if (
      !Array.isArray(docs) ||
      typeof totalDocs !== 'number' ||
      typeof hasNextPage !== 'boolean' ||
      docs.some((doc) => doc.id === undefined)
    ) {
      throw new Error(`${collection}: la página ${page} no tiene la forma de una lista de Payload`)
    }
    if (total !== undefined && totalDocs !== total) {
      throw new Error(
        `${collection}: cambió mientras se leía (de ${total} a ${totalDocs}); repite el script`,
      )
    }
    total = totalDocs
    const before = found.size
    for (const doc of docs) found.set(doc.id, doc)
    if (!hasNextPage) break
    if (found.size === before) {
      throw new Error(`${collection}: la página ${page} no trae nada nuevo y dice que hay más`)
    }
  }
  if (found.size !== total) {
    throw new Error(`${collection}: se leyeron ${found.size} documentos de ${total}`)
  }
  return [...found.values()]
}

/** Las páginas por la API REST de una web desplegada, sin sesión: solo lo que ve un visitante. */
export function restPageReader(
  origin: string,
  collection: string,
  fields: string[],
  request: (url: URL) => Promise<Response> = fetch,
): ReadPage {
  return async (page) => {
    const url = new URL(`/api/${collection}`, origin)
    url.searchParams.set('page', String(page))
    url.searchParams.set('limit', String(PAGE_SIZE))
    url.searchParams.set('depth', '0')
    url.searchParams.set('sort', 'id')
    for (const field of fields) url.searchParams.set(`select[${field}]`, 'true')
    const response = await request(url)
    if (response.status === 404) {
      throw new Error(
        `${url}: 404. Un sitio con el panel en su propio host (producción) no sirve esta API: lee su base con --database`,
      )
    }
    if (!response.ok) throw new Error(`${url}: ${response.status}`)
    return (await response.json()) as DocsPage
  }
}

/** Lo que se usa del local API de Payload. */
export interface FindsDocs {
  find(options: {
    collection: never
    page: number
    limit: number
    depth: number
    sort: string
    select: never
    overrideAccess: boolean
  }): Promise<unknown>
}

/** Las páginas por el local API, con el acceso de un visitante anónimo, como en restPageReader. */
export function localPageReader(
  payload: FindsDocs,
  collection: string,
  fields: string[],
): ReadPage {
  return async (page) =>
    (await payload.find({
      collection: collection as never,
      page,
      limit: PAGE_SIZE,
      depth: 0,
      sort: 'id',
      select: Object.fromEntries(fields.map((field) => [field, true])) as never,
      overrideAccess: false,
    })) as DocsPage
}

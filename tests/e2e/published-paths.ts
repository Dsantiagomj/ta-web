import type { ContentType, SearchIndex } from '../../src/lib/search/guide-index.ts'

/** Las páginas publicadas que revisa maquetacion.spec.ts en un sitio desplegado. */
export interface PublishedPaths {
  guide?: string
  achievement?: string
  dofus?: string
  page?: string
  checklists: string[]
}

/**
 * La primera página de cada tipo y todas las checklists, del índice público de la búsqueda
 * (`GET /api/search/guides`): viene entero y lo sirve cualquier host del sitio. La API REST de
 * Payload no: en producción da 404 y en dev corta las listas (src/collections/rest-limits.ts).
 */
export function publishedPaths(index: SearchIndex): PublishedPaths {
  const slugPath = (row: { 1: string } | undefined) => row && `/${row[1]}`
  // Una checklist En preparación enlaza a su página de antes, con la dirección completa.
  const content = (type: ContentType) =>
    (index.content ?? [])
      .filter((row) => row[0] === type && row[2].startsWith('/'))
      .map((row) => row[2])
  const guide = slugPath(index.guides[0])
  const achievement = slugPath(index.achievements?.[0])
  const [dofus] = content('dofus')
  const [page] = content('pagina')
  return {
    ...(guide && { guide }),
    ...(achievement && { achievement }),
    ...(dofus && { dofus }),
    ...(page && { page }),
    checklists: content('checklist'),
  }
}

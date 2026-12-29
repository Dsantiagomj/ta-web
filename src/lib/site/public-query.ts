// Los parámetros de las rutas públicas de /api que guarda la CDN. Railway guarda una copia por
// dirección, con todos sus parámetros: con uno que la ruta no lee, la misma respuesta se
// calculaba otra vez. El proxy (src/proxy.ts) manda esas peticiones a la dirección que ya está
// guardada, sin llegar a la ruta ni a la base. Código puro.
//
// Una ruta pública nueva con s-maxage, o un parámetro nuevo en una de estas, va también aquí.
import { PREVIEW_PARAM } from '../checklists/step-url'
import { POSTER_PROGRESS_URL } from '../checklists/poster-progress-url'
import { parseGuideId } from '../comments/rules'
import { decodeCursor } from '../members/page-cursor'
import { GUIDE_SEARCH_INDEX_URL } from '../search/guide-index'
import { LIVE_API_PATH } from './live'
import { comparablePath } from './panel-host'

type Params = Record<string, (value: string) => boolean>

const NONE: Params = {}

/** La versión del contenido (contentStamp) y la vista previa, que solo cuenta con un 1. */
const FRAGMENT: Params = {
  v: (value) => /^[0-9a-f]{12}$/.test(value),
  [PREVIEW_PARAM]: (value) => value === '1',
}

const ROUTES: [path: RegExp, params: Params][] = [
  [
    /^\/api\/comentarios$/,
    {
      guide: (value) => String(parseGuideId(value)) === value,
      before: (value) => decodeCursor(value) !== null,
    },
  ],
  [/^\/api\/pasos\/[^/]+\/[^/]+$/, FRAGMENT],
  [/^\/api\/objetos\/[^/]+$/, FRAGMENT],
  [/^\/api\/almanax\/\d{4}-\d\d$/, NONE],
  ...[
    '/api/almanax/anio',
    '/api/juegos/clasificacion',
    '/api/juegos/nombres',
    LIVE_API_PATH,
    GUIDE_SEARCH_INDEX_URL,
    POSTER_PROGRESS_URL,
  ].map((path): [RegExp, Params] => [new RegExp(`^${path}$`), NONE]),
]

const routeParams = (pathname: string): Params | undefined => {
  const path = comparablePath(pathname)
  return ROUTES.find(([route]) => route.test(path))?.[1]
}

/** Si es una de las rutas públicas de arriba. */
export const isPublicQueryRoute = (pathname: string): boolean => routeParams(pathname) !== undefined

/**
 * Los parámetros con los que hay que volver a pedir una ruta pública («» si ninguno), o null si
 * los que trae ya valen y están escritos igual, o la ruta no es de estas. De uno repetido queda
 * el primero que vale.
 */
export function publicQuery(pathname: string, search: string): string | null {
  if (!search) return null
  const params = routeParams(pathname)
  if (!params) return null
  const kept = new URLSearchParams()
  for (const [name, value] of new URLSearchParams(search)) {
    if (Object.hasOwn(params, name) && !kept.has(name) && params[name]!(value)) {
      kept.append(name, value)
    }
  }
  // Se compara el texto, no la cantidad: «?&» o «?guide=%37» no traen nada de más y aun así son
  // otra dirección para la CDN.
  const query = kept.toString()
  return query && search === `?${query}` ? null : query
}

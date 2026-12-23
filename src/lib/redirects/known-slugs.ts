import { createHash } from 'node:crypto'

import type { Payload } from 'payload'

import { stepNumber } from '@/lib/checklists/step-url'
import { isSlugFormat, RESERVED_SLUGS } from '@/lib/guides/slug'

import { readSlugRedirects } from './queries'
import { redirectResolver, redirectTarget } from './slug-redirects'

type Collection = 'quest-guides' | 'achievement-pages' | 'dofus-guides' | 'pages' | 'checklists'

const COLLECTIONS: Collection[] = [
  'quest-guides',
  'achievement-pages',
  'dofus-guides',
  'pages',
  'checklists',
]

/** Lo que el sitio sabe de las direcciones de primer nivel: las páginas y las cambiadas. */
export interface SlugLookup {
  /** Los slugs de lo publicado de las cinco colecciones con página (también En preparación). */
  pages: string[]
  /** Las direcciones que Torre cambió, como pares [antigua, nueva]. */
  redirects: [string, string][]
}

/**
 * Las páginas con algo que enseñar en /<slug>, todo lo publicado de las cinco colecciones con
 * página, también En preparación (lleva a Squarespace), y las direcciones que Torre cambió
 * (colección redirects, que llevan a su página nueva). Lo demás es un 404, y el proxy lo
 * resuelve sin pasar por la ruta /[slug], que guarda cada respuesta.
 */
export async function readSlugLookup(payload: Payload): Promise<SlugLookup> {
  const [pages, redirects] = await Promise.all([
    Promise.all(
      COLLECTIONS.map(async (collection) => {
        const { docs } = await payload.find({
          collection,
          where: { _status: { equals: 'published' } },
          select: { slug: true },
          depth: 0,
          draft: false,
          pagination: false,
          overrideAccess: false,
        })
        return docs.map((doc) => doc.slug).filter((slug): slug is string => Boolean(slug))
      }),
    ),
    readSlugRedirects(payload),
  ])
  return { pages: [...new Set(pages.flat())].sort(), redirects }
}

/** SlugLookup listo para buscar, sin recorrerlo en cada pregunta. */
export interface SlugIndex {
  pages: ReadonlySet<string>
  redirects: ReadonlyMap<string, string>
}

export const indexLookup = ({ pages, redirects }: SlugLookup): SlugIndex => ({
  pages: new Set(pages),
  redirects: new Map(redirects),
})

export interface SlugAnswer {
  known: boolean
  to?: string
}

/**
 * Qué responde /<slug>: `known` si hay algo (una página o una dirección cambiada) y `to`, el
 * slug final de la cadena, si es una dirección cambiada. Una página que publica una dirección
 * vieja gana a su fila, como en la ruta. Una cadena que da la vuelta es conocida pero sin
 * destino: la página la resuelve con un 404.
 */
export function answerLookup({ pages, redirects }: SlugIndex, slug: string): SlugAnswer {
  if (pages.has(slug)) return { known: true }
  if (!redirects.has(slug)) return { known: false }
  const to = redirectTarget(redirects, slug)
  return to ? { known: true, to } : { known: true }
}

/**
 * A dónde lleva un enlace a /<slug>, con la misma regla que answerLookup (lo que hace el proxy):
 * una página que existe gana a una fila vieja con su dirección; si no, el final de la cadena de
 * direcciones cambiadas, o undefined si el slug no se cambió.
 */
export function linkRedirects(lookup: SlugLookup): (slug: string) => string | null | undefined {
  const { pages, redirects } = indexLookup(lookup)
  const resolve = redirectResolver(redirects)
  return (slug) => (pages.has(slug.toLowerCase()) ? undefined : resolve(slug))
}

/**
 * La contraseña con la que el proxy llama a /slug-conocido: se calcula del secreto de Payload,
 * que el proxy y la ruta comparten sin guardarlo en ningún sitio, y la ruta no responde a quien
 * no la lleva. La lista es pública de todos modos; así no es otro endpoint abierto.
 */
export function lookupToken(env: Record<string, string | undefined>): string {
  return createHash('sha256')
    .update(`slug-conocido:${env.PAYLOAD_SECRET ?? ''}`)
    .digest('hex')
    .slice(0, 32)
}

/** Lo que el proxy hace con una dirección (ver classifyPath). */
export type PathClass = { kind: 'pass' } | { kind: 'lookup'; slug: string } | { kind: 'missing' }

// Las rutas de primer nivel que no son de /[slug]: se las lleva su propia ruta.
const OWN_ROUTES = new Set([
  'api',
  'admin',
  '_next',
  'vista-previa',
  'sistema',
  'buscar',
  // Las cuentas de miembros (AUTH-9): sus páginas, con subdirecciones, no son de /[slug].
  'entrar',
  'cuenta',
  'premium',
  'compacto',
  // Las guías guardadas (PREM-14).
  'guardadas',
  // El planificador de Dofus (PREM-10).
  'planificador',
  // La invitación a un grupo de checklist, /grupo/<código> (PREM-7).
  'grupo',
  'og',
  'slug-conocido',
  'no-existe',
])
// Los índices y /sin-conexion (PREM-14), páginas ISR sin subdirecciones.
const INDEXES = new Set(['checklists', 'metalogros', 'guias-dofus', 'sin-conexion'])
// Los archivos del sitio que genera Next, fuera de public/.
const GENERATED_FILE =
  /^\/(robots\.txt|ads\.txt|sitemap\.xml|(?:icon\d*|apple-icon)-[a-z0-9]+\.(?:png|svg|ico))$/

/**
 * Qué hace el proxy con una dirección para que ninguna que no sea una página deje una entrada
 * guardada (Next guarda cada respuesta de una página ISR, un 404 también):
 * - `pass`: es de una ruta propia (la portada, un índice, /api, /admin, /_next, la vista
 *   previa, robots y sitemap, un archivo de public/ que existe), o acaba en barra (Next la
 *   redirige antes de responder);
 * - `lookup`: puede ser una página (/<slug>), su tarjeta (/<slug>/og), un paso de una checklist
 *   (/<slug>/paso/<n>) o sus objetos (/<slug>/objetos): hay que preguntar si el slug existe;
 * - `missing`: no puede ser nada, lo que piden los escáneres (/zz.php, /WP-Login, /a/b/c,
 *   /checklists/x): un 404 sin guardar.
 */
export function classifyPath(
  pathname: string,
  publicFileExists: (path: string) => boolean,
): PathClass {
  if (pathname === '/' || GENERATED_FILE.test(pathname)) return { kind: 'pass' }
  if (pathname.includes('..') || pathname.includes('\0')) return { kind: 'missing' }
  if (pathname.endsWith('/')) return { kind: 'pass' }
  const segments = pathname.slice(1).split('/')
  const [first, second, third] = segments
  if (segments.length === 1 && (OWN_ROUTES.has(first) || INDEXES.has(first))) {
    return { kind: 'pass' }
  }
  if (OWN_ROUTES.has(first) && first !== 'slug-conocido' && first !== 'no-existe') {
    return { kind: 'pass' }
  }
  if (isSlugFormat(first) && !RESERVED_SLUGS.includes(first)) {
    const page = segments.length === 1
    const card = segments.length === 2 && second === 'og'
    // El paso de una checklist y sus objetos, para quien navega sin JavaScript.
    const step = segments.length === 3 && second === 'paso' && stepNumber(third) !== null
    const totals = segments.length === 2 && second === 'objetos'
    if (page || card || step || totals) return { kind: 'lookup', slug: first }
  }
  return publicFileExists(pathname) ? { kind: 'pass' } : { kind: 'missing' }
}

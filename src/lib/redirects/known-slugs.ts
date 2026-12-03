import { createHash } from 'node:crypto'

import type { Payload } from 'payload'

import { isSlugFormat, RESERVED_SLUGS } from '@/lib/guides/slug'

import { readSlugRedirects } from './queries'

type Collection = 'quest-guides' | 'achievement-pages' | 'dofus-guides' | 'pages' | 'checklists'

const COLLECTIONS: Collection[] = [
  'quest-guides',
  'achievement-pages',
  'dofus-guides',
  'pages',
  'checklists',
]

/**
 * Los slugs a los que /<slug> responde algo que no es un 404: todo lo publicado de las cinco
 * colecciones con página, también En preparación (lleva a Squarespace), más las direcciones
 * que Torre cambió (colección redirects, que llevan a su página nueva). Lo demás es un 404,
 * y el proxy lo resuelve sin pasar por la ruta /[slug], que guarda cada respuesta.
 */
export async function readKnownSlugs(payload: Payload): Promise<string[]> {
  const lists = await Promise.all([
    ...COLLECTIONS.map(async (collection) => {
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
    readSlugRedirects(payload).then((rows) => rows.map(([from]) => from)),
  ])
  return [...new Set(lists.flat())].sort()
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
  'og',
  'slug-conocido',
  'no-existe',
])
// Los índices, que no tienen subdirecciones.
const INDEXES = new Set(['checklists', 'metalogros', 'guias-dofus'])
// Los archivos del sitio que genera Next, fuera de public/.
const GENERATED_FILE =
  /^\/(robots\.txt|sitemap\.xml|(?:icon\d*|apple-icon)-[a-z0-9]+\.(?:png|svg|ico))$/

/**
 * Qué hace el proxy con una dirección para que ninguna que no sea una página deje una entrada
 * guardada (Next guarda cada respuesta de una página ISR, un 404 también):
 * - `pass`: es de una ruta propia (la portada, un índice, /api, /admin, /_next, la vista
 *   previa, robots y sitemap, un archivo de public/ que existe), o acaba en barra (Next la
 *   redirige antes de responder);
 * - `lookup`: puede ser una página (/<slug>) o su tarjeta (/<slug>/og): hay que preguntar si
 *   el slug existe;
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
  const [first, second] = segments
  if (segments.length === 1 && (OWN_ROUTES.has(first) || INDEXES.has(first))) {
    return { kind: 'pass' }
  }
  if (OWN_ROUTES.has(first) && first !== 'slug-conocido' && first !== 'no-existe') {
    return { kind: 'pass' }
  }
  if (isSlugFormat(first) && !RESERVED_SLUGS.includes(first)) {
    if (segments.length === 1 || (segments.length === 2 && second === 'og')) {
      return { kind: 'lookup', slug: first }
    }
  }
  return publicFileExists(pathname) ? { kind: 'pass' } : { kind: 'missing' }
}

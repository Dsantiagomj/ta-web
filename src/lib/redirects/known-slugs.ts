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
 * El slug de una dirección de un solo segmento con forma de slug y que no es de otra ruta
 * (/buscar, /og, /vista-previa…), o null: solo esas pueden ser una página de /[slug].
 */
export function isSlugCandidate(pathname: string): string | null {
  const match = /^\/([^/]+)$/.exec(pathname)
  const slug = match?.[1]
  return slug && isSlugFormat(slug) && !RESERVED_SLUGS.includes(slug) ? slug : null
}

// Los enlaces de Torre a su propia web (torrentearcano.com/<ruta>) en lo que escribe: el texto
// de las guías, los logros, las guías de Dofus, las páginas sueltas y las checklists, y los
// enlaces sueltos de una guía de Dofus. Cuando este sitio sirve esa ruta, el enlace pasa a ser
// relativo y, si la ruta pasa por una redirección que conocemos (la tabla de URL antiguas o una
// dirección cambiada), va directo a la página final. Si no la sirve no hay enlace: desde el
// cambio de dominio, Squarespace es esta misma web y llevaría a un 404 de aquí, así que se pinta
// el texto sin enlace. Lo usan las páginas, el importador (scripts/import/dofus-guides/site-links.ts)
// y el informe de enlaces (pnpm links:legacy). Código puro.
import { isReservedSlug } from '@/lib/guides/slug'
import { lookupLegacyUrl } from '@/lib/redirects/table'

import { LEGACY_SITE_ORIGIN } from './legacy'

/** Si /<slug> es una página que el sitio enseña (o una dirección cambiada que lleva a una). */
export type LiveSlug = (slug: string) => boolean

/**
 * Qué responde este sitio en una ruta: una página publicada, una ruta propia (la portada,
 * /metalogros, /buscar…), una URL antigua de la tabla de redirecciones que lleva a otra
 * página, o una que responde 410. null: nada, un 404.
 */
export type ServedKind = 'page' | 'route' | 'redirect' | 'gone'

/**
 * A dónde lleva una dirección cambiada (colección redirects): el slug final de la cadena;
 * `undefined` si /<slug> no es una de ellas; `null` si lo es pero su cadena da la vuelta (no lleva
 * a ninguna parte). Va aparte de LiveSlug, que no cambia (redirectResolver, slug-redirects.ts).
 */
export type SlugRedirect = (slug: string) => string | null | undefined

/** Un LiveSlug que además sabe a dónde llevan las direcciones cambiadas. */
export type LiveSlugWithRedirects = LiveSlug & { redirect?: SlugRedirect }

/** El mismo LiveSlug con las redirecciones de dirección cambiada, para siteLinkHref. */
export function withRedirects(live: LiveSlug, redirect: SlugRedirect): LiveSlugWithRedirects {
  return Object.assign((slug: string) => live(slug), { redirect })
}

const OWN_HOSTS = new Set(['torrentearcano.com', 'www.torrentearcano.com'])

/**
 * La ruta de la web de Torre a la que lleva un enlace («/emotes?x#y»): absoluto a
 * torrentearcano.com, con o sin www, o relativo. null si lleva a otra web, es un ancla o no
 * es una dirección.
 */
export function ownSitePath(href: string): string | null {
  const value = href.trim()
  if (value.startsWith('/')) return value.startsWith('//') ? null : value
  let url: URL
  try {
    url = new URL(value)
  } catch {
    return null
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') return null
  if (!OWN_HOSTS.has(url.hostname)) return null
  // Un «#» vacío al final no sale en url.hash, y es lo que marca un enlace sin destino.
  const hash = url.hash || (value.endsWith('#') ? '#' : '')
  return `${url.pathname}${url.search}${hash}`
}

/** Qué sirve este sitio en una ruta («/slug», con o sin consulta y ancla), o null. */
export function servedPath(path: string, live: LiveSlug): ServedKind | null {
  const pathname = path.split(/[?#]/u)[0]!.replace(/\/+$/u, '')
  if (pathname === '') return 'route'
  const slug = pathname.slice(1).toLowerCase()
  if (!pathname.startsWith('/') || slug.includes('/')) return null
  if (isReservedSlug(slug)) return 'route'
  const legacy = lookupLegacyUrl(pathname)
  if (legacy) return legacy.status === 410 ? 'gone' : 'redirect'
  return live(slug) ? 'page' : null
}

/** Un archivo en la raíz (/algo.pdf, /favicon.ico): un slug nunca lleva punto. */
const FILE_PATH = /\.[a-z0-9]{2,5}$/iu

/** Más saltos que estos es una tabla rota: sin enlace antes que dar vueltas. */
const MAX_HOPS = 8

/**
 * El enlace que se pinta (resolveSiteLink), o null si no lleva a nada que este sitio sirva (se pinta el texto sin
 * enlace). Relativo si lleva a la web de Torre y este sitio sirve esa ruta; si la ruta es una
 * URL antigua de la tabla o una dirección cambiada, va directo a la página final, con su ancla
 * (la del destino, o si no la del enlace), siguiendo la cadena y parando si da la vuelta. Una
 * URL que aquí responde 410 no lleva a nada. Una subruta (/s/guia.pdf, /api/…) o un archivo en la
 * raíz (/algo.pdf) no es una página del sitio y se deja como se escribió, igual que lo que no es la web de Torre.
 * `redirect` son las direcciones cambiadas; por defecto, las de `live` (withRedirects).
 */
export function resolveSiteLink(
  href: string,
  live: LiveSlug,
  redirect?: SlugRedirect,
): string | null {
  const path = ownSitePath(href)
  if (path === null) return href
  const resolve = redirect ?? (live as LiveSlugWithRedirects).redirect
  const first = splitPath(path)
  if (first.pathname.slice(1).includes('/') || FILE_PATH.test(first.pathname)) return href
  let { pathname, hash } = first
  const seen = new Set<string>()
  for (let hop = 0; hop <= MAX_HOPS; hop++) {
    const key = pathname.toLowerCase()
    if (seen.has(key)) return null
    seen.add(key)
    const legacy = lookupLegacyUrl(pathname)
    if (legacy?.status === 410) return null
    if (legacy) {
      const next = splitPath(legacy.to)
      pathname = next.pathname
      hash = next.hash || hash
      continue
    }
    const moved = isReservedSlug(key.slice(1)) ? undefined : resolve?.(key.slice(1))
    if (moved === null) return null
    if (moved !== undefined) {
      pathname = `/${moved}`
      continue
    }
    const kind = servedPath(pathname, live)
    if (kind === null || kind === 'gone') return null
    // Sin redirecciones de por medio, el enlace se queda como lo escribió Torre (con su consulta).
    return hop === 0 ? path : `${pathname}${hash}`
  }
  return null
}

/**
 * resolveSiteLink para lo que aún mira a Squarespace, el importador y el informe de pnpm
 * links:legacy: lo que no lleva a nada se queda con su dirección de la web de siempre (un
 * absoluto tal cual, uno relativo pasado a absoluto), y el informe lo cuenta como por
 * resolver. Las páginas pintan resolveSiteLink: sin enlace.
 */
export function siteLinkHref(href: string, live: LiveSlug, redirect?: SlugRedirect): string {
  const path = ownSitePath(href)
  const subroute = path !== null && splitPath(path).pathname.slice(1).includes('/')
  const resolved = subroute ? null : resolveSiteLink(href, live, redirect)
  if (resolved !== null) return resolved
  return href.startsWith('/') ? `${LEGACY_SITE_ORIGIN}${href}` : href
}

/** La ruta sin consulta ni ancla y el ancla («#x», o «» si no tiene). */
function splitPath(path: string): { pathname: string; hash: string } {
  const hashAt = path.indexOf('#')
  const hash = hashAt === -1 ? '' : path.slice(hashAt)
  const pathname = path.slice(0, hashAt === -1 ? undefined : hashAt).split('?')[0]!
  return { pathname: pathname.replace(/\/+$/u, '') || '/', hash }
}

/**
 * Squarespace dejó algunas coordenadas enlazadas a la propia guía con un «#» vacío: no llevan
 * a ninguna parte. Absolutas o ya pasadas a relativas.
 */
export function isPlaceholderHref(href: string): boolean {
  const path = ownSitePath(href)
  return path !== null && path.endsWith('#')
}

type Json = Record<string, unknown>

const isObject = (value: unknown): value is Json =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

/** Un nodo de enlace de Lexical con una URL escrita (no un enlace interno a un documento). */
function linkUrl(node: Json): string | null {
  if (node.type !== 'link' && node.type !== 'autolink') return null
  const fields = node.fields
  if (!isObject(fields) || fields.linkType === 'internal') return null
  return typeof fields.url === 'string' ? fields.url : null
}

/**
 * Los mismos datos con cada enlace de texto rico (nodos `link` y `autolink` de Lexical) pasado
 * por siteLinkHref, estén donde estén: el cuerpo, los pasos, los bloques. Un enlace que no lleva
 * a nada se sustituye por su texto. No toca el original (puede venir de la caché) y devuelve el
 * mismo objeto donde nada cambia.
 */
export function withSiteLinks<T>(value: T, live: LiveSlug, redirect?: SlugRedirect): T {
  return rewrite(value, live, redirect) as T
}

function rewrite(value: unknown, live: LiveSlug, redirect?: SlugRedirect): unknown {
  if (Array.isArray(value)) {
    let changed = false
    const out = value.flatMap((item): unknown[] => {
      const url = isObject(item) ? linkUrl(item) : null
      if (url !== null && resolveSiteLink(url, live, redirect) === null) {
        changed = true
        // Sin enlace queda su texto, con lo que lleve dentro (negrita, cursiva…).
        const children = (item as Json).children
        return Array.isArray(children) ? (rewrite(children, live, redirect) as unknown[]) : []
      }
      const next = rewrite(item, live, redirect)
      if (next !== item) changed = true
      return [next]
    })
    return changed ? out : value
  }
  if (!isObject(value)) return value
  let out: Json | null = null
  const url = linkUrl(value)
  if (url !== null) {
    const href = resolveSiteLink(url, live, redirect)
    if (href !== null && href !== url) {
      out = { ...value, fields: { ...(value.fields as Json), url: href } }
    }
  }
  for (const [key, child] of Object.entries(value)) {
    if (key === 'fields' && out) continue
    const next = rewrite(child, live, redirect)
    if (next !== child) {
      out ??= { ...value }
      out[key] = next
    }
  }
  return out ?? value
}

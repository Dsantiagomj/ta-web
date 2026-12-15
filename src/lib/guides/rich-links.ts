// Adónde lleva un enlace del texto enriquecido de Torre. Código puro: lo usan la prosa de las
// guías (src/components/game/GuideRichText.tsx) y la ficha de la guía de Dofus, que pinta un
// prerrequisito que es solo un enlace como una fila de misión (src/lib/dofus-guides/page.ts).

import { isPlaceholderHref } from '@/lib/site/site-links'

/** Solo enlaces web, de correo o del propio sitio; cualquier otro protocolo se descarta. */
export function safeHref(url: unknown): string | null {
  if (typeof url !== 'string' || !url.trim()) return null
  // El navegador quita tabuladores y saltos de línea de un href: «/\t/host» acaba en «//host».
  const href = url.replace(/[\t\n\r]/g, '').trim()
  // «//host» y «/\host» son de otro dominio: el navegador lee «\» como «/» en http(s).
  if (href.startsWith('/') || href.startsWith('#')) return /^\/[/\\]/.test(href) ? null : href
  try {
    return ['http:', 'https:', 'mailto:'].includes(new URL(href).protocol) ? href : null
  } catch {
    return null
  }
}

export interface LinkFields {
  url?: string
  newTab?: boolean
  linkType?: 'custom' | 'internal'
  doc?: { relationTo?: string; value?: unknown }
}

// Las colecciones que viven en /<slug> (AGENTS.md, Guide URLs). Las que tienen `state` solo
// tienen página Publicadas: En preparación, /<slug> da 404 (logros, guías de Dofus) o lleva a
// Squarespace (páginas sueltas y checklists, legacyRoute en src/lib/site/legacy.ts), así que el
// enlace va directo a su `legacyHref`, como en el pie, o a nada.
const ROOT_COLLECTIONS = new Set(['quest-guides'])
const STATEFUL_ROOT_COLLECTIONS = new Set([
  'achievement-pages',
  'dofus-guides',
  'pages',
  'checklists',
])

type LinkedDoc = { slug?: unknown; state?: unknown; legacyHref?: unknown }

function internalHref(relationTo: string | undefined, doc: LinkedDoc): string | null {
  if (typeof doc.slug !== 'string' || !relationTo) return null
  if (ROOT_COLLECTIONS.has(relationTo)) return `/${doc.slug}`
  if (!STATEFUL_ROOT_COLLECTIONS.has(relationTo)) return null
  return doc.state === 'published' ? `/${doc.slug}` : safeHref(doc.legacyHref)
}

// Un enlace interno a algo con página en /<slug> lleva a ella; a cualquier otra cosa (una clase,
// una imagen), todavía a nada. Los enlaces de Torre a su propia web llegan ya resueltos por la
// página (withSiteLinks, src/lib/site/site-links.ts): relativos si el sitio sirve esa ruta. Las
// coordenadas que Squarespace dejó enlazadas a la propia guía con un «#» vacío no llevan a
// ninguna parte, así que quedan como texto.
export function linkHref(fields: LinkFields): string | null {
  if (fields.linkType !== 'internal') {
    const href = safeHref(fields.url)
    return href && !isPlaceholderHref(href) ? href : null
  }
  const value = fields.doc?.value
  if (!value || typeof value !== 'object') return null
  return internalHref(fields.doc?.relationTo, value as LinkedDoc)
}

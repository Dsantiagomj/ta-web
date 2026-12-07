import type { TitleLinkOptions, TitleLinks } from './title-links'

// En el texto rico de Torre (guías, logros, guías de Dofus, páginas, checklists), un nodo de texto
// que es entero el título de una página publicada pasa a enlazarla. Solo el nodo entero
// (`exact`): dentro de una frase libre no se enlaza nada, para no inventar enlaces. Código puro,
// sin tocar el original (puede venir de la caché).

type Json = Record<string, unknown>

const isObject = (value: unknown): value is Json =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

/** Nodos dentro de los cuales un texto ya tiene destino (o es código). */
const LINKED = new Set(['link', 'autolink'])

function linkNode(href: string, text: Json): Json {
  return {
    type: 'link',
    version: 1,
    fields: { url: href, linkType: 'custom', newTab: false },
    children: [text],
  }
}

/** El nodo de texto como [espacios, enlace, espacios], o el mismo nodo si no es un título. */
function linkText(node: Json, titles: TitleLinks, options: TitleLinkOptions): Json[] | null {
  if (node.type !== 'text' || typeof node.text !== 'string') return null
  const trimmed = node.text.trim()
  const link = trimmed ? titles.exact(trimmed, options) : undefined
  if (!link) return null
  const start = node.text.length - node.text.trimStart().length
  const end = node.text.length - node.text.trimEnd().length
  return [
    ...(start ? [{ ...node, text: node.text.slice(0, start) }] : []),
    linkNode(link.href, { ...node, text: trimmed }),
    ...(end ? [{ ...node, text: node.text.slice(node.text.length - end) }] : []),
  ]
}

function rewrite(value: unknown, titles: TitleLinks, options: TitleLinkOptions): unknown {
  if (Array.isArray(value)) {
    let changed = false
    const out = value.flatMap((item) => {
      const linked = isObject(item) ? linkText(item, titles, options) : null
      if (linked) {
        changed = true
        return linked
      }
      const next = rewrite(item, titles, options)
      if (next !== item) changed = true
      return [next]
    })
    return changed ? out : value
  }
  if (!isObject(value)) return value
  // Lo que ya es un enlace conserva su destino.
  if (typeof value.type === 'string' && LINKED.has(value.type)) return value
  let out: Json | null = null
  for (const [key, child] of Object.entries(value)) {
    const next = rewrite(child, titles, options)
    if (next !== child) {
      out ??= { ...value }
      out[key] = next
    }
  }
  return out ?? value
}

/**
 * Los mismos datos con cada nodo de texto que es entero el título de una página publicada
 * convertido en enlace a ella. Devuelve el mismo objeto donde nada cambia.
 */
export function withTitleLinks<T>(value: T, titles: TitleLinks, options: TitleLinkOptions = {}): T {
  return rewrite(value, titles, options) as T
}

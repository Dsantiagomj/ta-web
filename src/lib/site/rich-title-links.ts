import type { TitleLinkOptions, TitleLinks } from './title-links'

// En el texto rico de Torre (guías, logros, guías de Dofus, páginas, checklists), un bloque cuyo
// único texto es el título de una página publicada (un párrafo o un punto de lista, quizá con un
// signo suelto detrás) pasa a enlazarla. Nunca un trozo de una frase, aunque lleve negrita: Lexical
// parte la frase en nodos por formato. Ni encabezados ni código. Código puro, sin tocar el
// original (puede venir de la caché).

type Json = Record<string, unknown>

const isObject = (value: unknown): value is Json =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

/** Nodos dentro de los cuales no se enlaza: ya tienen destino, son títulos o son código. */
const SKIPPED = new Set(['link', 'autolink', 'heading', 'code'])

/** El bit de formato de Lexical para el código en línea. */
const CODE_FORMAT = 16

const isText = (node: unknown): node is Json & { text: string } =>
  isObject(node) && node.type === 'text' && typeof node.text === 'string'

/** Con letras o cifras: lo demás (un «:», un punto, espacios) no cuenta como otro texto. */
const hasWords = (text: string) => /[\p{L}\p{N}]/u.test(text)

/**
 * El único nodo con palabras de unos hermanos que son todos texto, o null: con otro texto, un
 * enlace o cualquier otro nodo al lado, el título está dentro de una frase.
 */
function soleText(items: unknown[]): number | null {
  if (!items.every(isText)) return null
  const worded = items.flatMap((item, index) => (hasWords(item.text) ? [index] : []))
  return worded.length === 1 ? worded[0]! : null
}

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
  if (!isText(node) || (Number(node.format) & CODE_FORMAT) !== 0) return null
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
    const sole = soleText(value)
    const out = value.flatMap((item, index) => {
      const linked = index === sole ? linkText(item as Json, titles, options) : null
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
  // Lo que ya es un enlace conserva su destino; los encabezados y el código quedan como están.
  if (typeof value.type === 'string' && SKIPPED.has(value.type)) return value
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

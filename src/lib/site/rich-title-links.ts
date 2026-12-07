import type { TitleFindOptions, TitleLinkOptions, TitleLinks } from './title-links'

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

/**
 * El texto de un nodo y de sus hijos, para buscar títulos en la frase entera. Un salto de
 * línea o un tabulador separan palabras: sin ellos, «bosque» y «Luego» se leerían pegadas.
 */
function plainText(node: unknown): string {
  if (isText(node)) return node.text
  if (isObject(node) && node.type === 'linebreak') return '\n'
  if (isObject(node) && node.type === 'tab') return '\t'
  if (!isObject(node) || !Array.isArray(node.children)) return ''
  return node.children.map(plainText).join('')
}

/** Un nodo de texto partido en trozos: enlace en cada título que cae entero dentro de él. */
function splitText(
  node: Json & { text: string },
  at: number,
  matches: { start: number; end: number; href: string }[],
): Json[] {
  const out: Json[] = []
  let done = 0
  for (const match of matches) {
    const start = match.start - at
    const end = match.end - at
    if (start > done) out.push({ ...node, text: node.text.slice(done, start) })
    out.push(linkNode(match.href, { ...node, text: node.text.slice(start, end) }))
    done = end
  }
  if (done < node.text.length) out.push({ ...node, text: node.text.slice(done) })
  return out
}

function rewriteInline(value: unknown, titles: TitleLinks, options: TitleFindOptions): unknown {
  if (Array.isArray(value)) {
    // La frase es todo lo que cuelga del mismo padre: el marco de un título de una palabra se
    // mira en ella entera, aunque la negrita la parta en varios nodos de texto.
    const matches = value.some(isText) ? titles.find(value.map(plainText).join(''), options) : []
    let changed = false
    let at = 0
    const out = value.flatMap((item) => {
      const from = at
      const to = from + plainText(item).length
      at = to
      const inside = matches.filter((match) => match.start >= from && match.end <= to)
      if (isText(item) && (Number(item.format) & CODE_FORMAT) === 0 && inside.length > 0) {
        changed = true
        return splitText(item, from, inside)
      }
      const next = rewriteInline(item, titles, options)
      if (next !== item) changed = true
      return [next]
    })
    return changed ? out : value
  }
  if (!isObject(value)) return value
  if (typeof value.type === 'string' && SKIPPED.has(value.type)) return value
  let out: Json | null = null
  for (const [key, child] of Object.entries(value)) {
    const next = rewriteInline(child, titles, options)
    if (next !== child) {
      out ??= { ...value }
      out[key] = next
    }
  }
  return out ?? value
}

/**
 * Los mismos datos con un enlace en cada título de una página publicada que aparece dentro de
 * una frase: solo el título, con su formato, y el resto de la frase como estaba. No toca lo que
 * ya es enlace, código ni encabezados, ni un título partido entre nodos de texto. Devuelve el
 * mismo objeto donde nada cambia.
 */
export function withInlineTitleLinks<T>(
  value: T,
  titles: TitleLinks,
  options: TitleFindOptions = {},
): T {
  return rewriteInline(value, titles, options) as T
}

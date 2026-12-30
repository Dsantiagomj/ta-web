// Las misiones de alineamiento de una página de logro. El juego pide «Alineamiento 10», no misiones, así
// que no están enlazadas: las escribió Torre en su texto, una lista por ciudad. Aquí se sacan de él para
// pintarlas como las de cualquier logro, con una vía por ciudad. Código puro, sin tocar el original
// (puede venir de la caché).

import { cityOf, type City, type LexicalNode } from '@/lib/guides/city-lists'
import { slugify } from '@/lib/dofusdb/map-quest'
import type { RichTextState } from '@/lib/guides/page'

export interface CityQuest {
  /** Su número en el alineamiento, del 1 al 100. Las de una orden no llevan. */
  number?: number
  title: string
  /** La guía que enlazó Torre, tal cual: puede ser una dirección vieja de Squarespace. */
  slug?: string
  /** «Orden del Ojo Atento». */
  order?: string
}

export interface CityQuests {
  /** Basta con una de cada ciudad: la de tu orden. */
  choice: boolean
  /** Bonta y luego Brakmar. */
  cities: { city: City; rows: CityQuest[] }[]
  /** Cada texto sin esas listas, o null si no queda nada. */
  rest: (RichTextState | null)[]
}

type Text = RichTextState | null | undefined

const CITIES: City[] = ['bonta', 'brakmar']

const plain = (node: LexicalNode): string =>
  typeof node.text === 'string' ? node.text : (node.children ?? []).map(plain).join('')
const clean = (text: string) => text.trim().replace(/(?<!\.)\.$|:$/, '')

const linksIn = (node: LexicalNode): LexicalNode[] =>
  node.type === 'link' || node.type === 'autolink' ? [node] : (node.children ?? []).flatMap(linksIn)

const slugOf = (link: LexicalNode) =>
  /^\/([a-z0-9-]+)$/.exec((link.fields as { url?: string } | undefined)?.url ?? '')?.[1]

/** Las misiones de un punto de la lista: las que enlaza o, sin enlace, la que nombra. */
function rowsOf(item: LexicalNode): CityQuest[] {
  const links = linksIn(item)
  if (links.length === 0) return [{ title: clean(plain(item)) }]
  return links.map((link) => {
    const slug = slugOf(link)
    return { title: clean(plain(link)), ...(slug && { slug }) }
  })
}

/** Una lista numerada bajo «Bonta:»: el número es el de la misión. */
const numbered = (list: LexicalNode): CityQuest[] =>
  (list.children ?? []).flatMap((item) =>
    rowsOf(item).map((row) => ({ number: Number(item.value), ...row })),
  )

/** Una lista que empieza por la ciudad y reparte sus misiones por órdenes. */
function ordered(items: LexicalNode[]): CityQuest[] {
  let order = ''
  return items.flatMap((item) => {
    if (linksIn(item).length > 0) return rowsOf(item).map((row) => ({ ...row, order }))
    order = clean(plain(item))
    return []
  })
}

/**
 * Las direcciones de sus guías: la que enlazó Torre y la de su nombre, que es la buena cuando la enlazada
 * es la vieja, sin la «ñ», y la que tendrá la que aún no se ha publicado.
 */
export const cityGuideSlugs = (found: CityQuests | null): string[] =>
  (found?.cities ?? []).flatMap(({ rows }) =>
    rows.flatMap(({ slug, title }) => [...(slug ? [slug] : []), slugify(title)]),
  )

/**
 * Las misiones con las que vale cada fila de una ciudad. Con tres o más del mismo número, el juego pide la
 * primera y uno de sus finales («Maestro espía» y luego matar al estratega, dejarlo ir o pagarle): hecho
 * uno, valen los demás. La suya va delante, que es la que se marca (markChange).
 */
export function cityQuestIds(rows: readonly { number?: number; ids: number[] }[]): number[][] {
  return rows.map((row) => {
    const endings = row.number ? rows.filter(({ number }) => number === row.number).slice(1) : []
    if (!endings.includes(row)) return row.ids
    return [...new Set([...row.ids, ...endings.flatMap(({ ids }) => ids)])]
  })
}

export function cityQuests(texts: readonly Text[]): CityQuests | null {
  const found = new Map<City, CityQuest[]>()
  let choice = false
  const rest = texts.map((state): RichTextState | null => {
    const nodes = (state as { root?: { children?: unknown } } | null | undefined)?.root?.children
    if (!state || !Array.isArray(nodes)) return state ?? null
    const kept: LexicalNode[] = []
    for (let index = 0; index < nodes.length; index++) {
      const node = nodes[index] as LexicalNode
      const next = nodes[index + 1] as LexicalNode | undefined
      const under = next?.type === 'list' ? cityOf(node) : null
      const [head, ...items] = node.type === 'list' ? (node.children ?? []) : []
      const inside = head ? cityOf({ ...head, type: 'paragraph' }) : null
      if (under) {
        found.set(under, numbered(next!))
        index++
      } else if (inside) {
        found.set(inside, ordered(items))
        choice = true
      } else kept.push(node)
    }
    if (!kept.some((node) => node.type !== 'paragraph' || plain(node).trim())) return null
    return { ...state, root: { ...state.root, children: kept } } as RichTextState
  })
  const cities = CITIES.map((city) => ({ city, rows: found.get(city) ?? [] }))
  // Sin guías en una de las dos no se sabe repartir: la página se queda con el texto de Torre.
  if (!cities.every(({ rows }) => rows.some(({ slug }) => slug))) return null
  return { choice, cities, rest }
}

// Las misiones de Bonta y de Brâkmar en el texto de Torre (DESIGN.md, City lists). Él las
// separa con un párrafo que solo dice la ciudad («Bonta:», «Brakmar:») y la lista debajo; esa
// pareja pasa a ser un nodo cityList, y los seguidos van juntos en un cityLists, que
// GuideRichText pinta como los paneles de las ciudades. Código puro, sin tocar el original
// (puede venir de la caché).

export type City = 'bonta' | 'brakmar'

/** El nombre que sale en el panel, como lo escribe el juego. */
export const CITY_NAMES: Record<City, string> = { bonta: 'Bonta', brakmar: 'Brâkmar' }

export interface LexicalNode {
  type: string
  version: number
  text?: string
  children?: LexicalNode[]
  [key: string]: unknown
}

export interface CityListNode {
  type: 'cityList'
  version: 1
  city: City
  children: LexicalNode[]
}

export interface CityListsNode {
  type: 'cityLists'
  version: 1
  children: CityListNode[]
}

const plainText = (node: LexicalNode): string =>
  typeof node.text === 'string' ? node.text : (node.children ?? []).map(plainText).join('')

/** La ciudad de un párrafo que solo la nombra, con o sin dos puntos, tilde o mayúsculas. */
export function cityOf(node: LexicalNode): City | null {
  if (node.type !== 'paragraph') return null
  const label = plainText(node)
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .trim()
    .replace(/\s*:$/, '')
    .toLowerCase()
  return label === 'bonta' || label === 'brakmar' ? label : null
}

/**
 * El mismo texto con cada «Bonta:» o «Brakmar:» seguido de una lista convertido en el panel de
 * su ciudad. Devuelve el mismo objeto si no hay ninguno.
 */
export function withCityLists<T extends { root: { children: unknown[] } }>(state: T): T {
  // Un bloque vacío de un borrador puede llegar sin estado o sin raíz: se deja como viene.
  const children = (state as { root?: { children?: unknown } } | null | undefined)?.root?.children
  if (!Array.isArray(children)) return state
  const nodes = children as LexicalNode[]
  const out: (LexicalNode | CityListsNode)[] = []
  let changed = false
  for (let index = 0; index < nodes.length; index++) {
    const node = nodes[index]!
    const next = nodes[index + 1]
    const city = cityOf(node)
    if (!city || next?.type !== 'list') {
      out.push(node)
      continue
    }
    const panel: CityListNode = { type: 'cityList', version: 1, city, children: [next] }
    const last = out.at(-1)
    if (last?.type === 'cityLists') (last as CityListsNode).children.push(panel)
    else out.push({ type: 'cityLists', version: 1, children: [panel] })
    index++
    changed = true
  }
  return changed ? { ...state, root: { ...state.root, children: out } } : state
}

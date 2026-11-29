// Cada coordenada sobre su captura (DESIGN.md, Steps). Torre suele cerrar el texto de un paso
// con un párrafo por posición ([-8,-4], [-7,-3]) y debajo una captura de cada una. En la
// rejilla de capturas (.figs) esos chips quedaban apilados encima y no se sabía cuál era de
// cuál. Aquí, al pintar, esos párrafos pasan a las capturas, en orden: la primera coordenada
// a la primera captura. Solo si hay exactamente tantas como capturas: nunca una coordenada
// sobre la captura que no es. A veces la primera va al final de la frase que las presenta
// («Las posiciones son [-9,-3]:», y debajo «[-9,0]»): esa también cuenta. Código puro; no
// cambia lo guardado.

import { type Coordinates, parseCoordinates, splitCoordinates } from './coordinates'
import type { GuideBlock } from './page'

type LexicalNode = { type?: string; text?: string; children?: LexicalNode[] }
type ImageBlock = Extract<GuideBlock, { kind: 'image' }>
type RichTextBlock = Extract<GuideBlock, { kind: 'richText' }>

/** Los nodos de primer nivel de un bloque de prosa. */
function topNodes(block: RichTextBlock): LexicalNode[] {
  return (block.content.root as unknown as LexicalNode).children ?? []
}

/** El texto de un párrafo hecho solo de textos (con o sin formato), o null si lleva otra cosa. */
function paragraphText(node: LexicalNode): string | null {
  if (node.type !== 'paragraph') return null
  const children = node.children ?? []
  if (!children.every((child) => child.type === 'text')) return null
  return children.map((child) => child.text ?? '').join('')
}

/** Un párrafo sin nada que leer: sin hijos o solo con espacios. */
function isEmptyParagraph(node: LexicalNode): boolean {
  return paragraphText(node)?.trim() === ''
}

/** Las coordenadas de un párrafo que no tiene nada más (sin enlaces ni otros nodos), o null. */
function paragraphCoordinates(node: LexicalNode): Coordinates | null {
  const text = paragraphText(node)
  return text === null ? null : parseCoordinates(text)
}

/** Dónde empieza el final de coordenadas de la prosa: un bloque y un nodo dentro de él. */
interface Cut {
  block: number
  node: number
}

/**
 * Una frase que acaba en su única coordenada, con dos puntos o sin ellos («Las posiciones
 * son [-9,-3]:»): la coordenada y dónde empieza en el texto, o null.
 */
function leadCoordinates(
  node: LexicalNode,
): { coordinates: Coordinates; at: number; colon: boolean } | null {
  const text = paragraphText(node)
  if (text === null) return null
  const parts = splitCoordinates(text)
  const found = parts.filter((part) => typeof part !== 'string')
  if (found.length !== 1) return null
  const [lead, coordinates, tail = ''] = parts
  if (typeof lead !== 'string' || !lead.trim() || typeof coordinates === 'string') return null
  if (typeof tail !== 'string' || !/^\s*:?\s*$/.test(tail)) return null
  return { coordinates: coordinates!, at: lead.length, colon: tail.includes(':') }
}

/** El párrafo de la frase sin su coordenada: el texto hasta ella y, si los había, sus dos puntos. */
function leadParagraph(node: LexicalNode, at: number, colon: boolean): LexicalNode {
  const kept: LexicalNode[] = []
  let offset = 0
  for (const child of node.children ?? []) {
    const value = child.text ?? ''
    if (offset < at) kept.push({ ...child, text: value.slice(0, at - offset) })
    offset += value.length
  }
  const last = kept.at(-1)!
  kept[kept.length - 1] = { ...last, text: `${last.text!.trimEnd()}${colon ? ':' : ''}` }
  return { ...node, children: kept.filter((child) => child.text) }
}

/**
 * Las coordenadas del final de la prosa que va justo antes de unas capturas, en orden, y
 * dónde empiezan. Recorre hacia atrás los bloques de prosa seguidos y sus párrafos: cuenta
 * los de solo coordenadas, salta los vacíos y para en cualquier otra cosa.
 */
function trailingCoordinates(blocks: GuideBlock[]): {
  found: Coordinates[]
  cut?: Cut
  /** El párrafo donde paró, si es una frase que acaba en su única coordenada. */
  lead?: Cut & NonNullable<ReturnType<typeof leadCoordinates>>
} {
  const found: Coordinates[] = []
  let cut: Cut | undefined
  for (let b = blocks.length - 1; b >= 0; b--) {
    const block = blocks[b]!
    if (block.kind !== 'richText') break
    const nodes = topNodes(block)
    for (let n = nodes.length - 1; n >= 0; n--) {
      const node = nodes[n]!
      if (isEmptyParagraph(node)) continue
      const coordinates = paragraphCoordinates(node)
      if (!coordinates) {
        const lead = leadCoordinates(node)
        return { found, cut, ...(lead && { lead: { block: b, node: n, ...lead } }) }
      }
      found.unshift(coordinates)
      cut = { block: b, node: n }
    }
  }
  return { found, cut }
}

/** La prosa sin su final de coordenadas: sin un bloque que se quede sin nada que leer. */
function withoutTail(blocks: GuideBlock[], cut: Cut): GuideBlock[] {
  const kept = blocks.slice(0, cut.block)
  const block = blocks[cut.block] as RichTextBlock
  const nodes = topNodes(block).slice(0, cut.node)
  if (nodes.some((node) => !isEmptyParagraph(node))) {
    const root = { ...block.content.root, children: nodes } as typeof block.content.root
    kept.push({ ...block, content: { ...block.content, root } })
  }
  return kept
}

/** La prosa con la frase de la lista sin su coordenada; no toca los bloques que recibe. */
function withoutLeadCoordinates(
  blocks: GuideBlock[],
  lead: Cut & { at: number; colon: boolean },
): GuideBlock[] {
  return blocks.map((block, b) => {
    if (b !== lead.block || block.kind !== 'richText') return block
    const nodes = topNodes(block).map((node, n) =>
      n === lead.node ? leadParagraph(node, lead.at, lead.colon) : node,
    )
    const root = { ...block.content.root, children: nodes } as typeof block.content.root
    return { ...block, content: { ...block.content, root } }
  })
}

/**
 * Los bloques con cada coordenada de la prosa sobre su captura: cuando N capturas seguidas
 * llevan justo encima, al final de la prosa, exactamente N párrafos que solo tienen unas
 * coordenadas, esos párrafos salen de la prosa y cada captura lleva las suyas. Los párrafos
 * vacíos entre ellos o detrás no cuentan y se van con ellos. Con otra cuenta, todo igual.
 */
export function coordinatesOverShots(blocks: GuideBlock[]): GuideBlock[] {
  let out: GuideBlock[] = []
  let index = 0
  while (index < blocks.length) {
    const block = blocks[index]!
    if (block.kind !== 'image') {
      out.push(block)
      index++
      continue
    }
    const run: ImageBlock[] = []
    while (blocks[index]?.kind === 'image') run.push(blocks[index++] as ImageBlock)
    const { found, cut, lead } = trailingCoordinates(out)
    if (cut && found.length === run.length) {
      out = withoutTail(out, cut)
      out.push(...run.map((image, i) => ({ ...image, coordinates: found[i]! })))
    } else if (cut && lead && found.length + 1 === run.length) {
      // La frase solo presta su coordenada si cierra una lista: con al menos un párrafo de
      // solo coordenadas detrás, que es lo que hace cuadrar la cuenta.
      out = withoutLeadCoordinates(withoutTail(out, cut), lead)
      const all = [lead.coordinates, ...found]
      out.push(...run.map((image, i) => ({ ...image, coordinates: all[i]! })))
    } else {
      out.push(...run)
    }
  }
  return out
}

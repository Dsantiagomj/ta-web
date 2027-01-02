// «En esta página»: los apartados de una página larga (los textos legales), en código puro.
import { slugify } from '@/lib/dofusdb/map-quest'
import type { GuideBlock, GuideContent } from '@/lib/guides/page'

export interface PageHeading {
  /** El ancla del apartado: `#que-datos-tratamos`. */
  id: string
  /** El título sin su número: «Qué datos tratamos». */
  text: string
}

type Node = { type?: string; tag?: string; text?: unknown; id?: string; children?: Node[] }

const textOf = (node: Node): string =>
  typeof node.text === 'string' ? node.text : (node.children ?? []).map(textOf).join('')

/** El único h1 es el título de la página: el del texto sale como h2 (GuideRichText). */
const isSection = ({ type, tag }: Node) => type === 'heading' && (tag === 'h1' || tag === 'h2')

/**
 * Los apartados del texto y el mismo contenido con su ancla en cada título (`id`, que pinta
 * GuideRichText). Dos títulos iguales no comparten ancla. Los pasos no cuentan: van con su h3.
 */
export function outlinePage(content: GuideContent): {
  content: GuideContent
  headings: PageHeading[]
} {
  const headings: PageHeading[] = []
  const taken = new Map<string, number>()
  const anchored = (node: Node): Node => {
    if (!isSection(node)) return node
    const text = textOf(node)
      .replace(/^\s*\d+\.\s*/, '')
      .trim()
    const base = slugify(text)
    if (!base) return node
    const times = (taken.get(base) ?? 0) + 1
    taken.set(base, times)
    const id = times > 1 ? `${base}-${times}` : base
    headings.push({ id, text })
    return { ...node, id }
  }
  const anchorBlock = (block: GuideBlock): GuideBlock => {
    if (block.kind !== 'richText') return block
    // Un bloque vacío de un borrador puede llegar sin texto: se deja como viene.
    const root = (block.content as { root?: Node } | null)?.root
    if (!root) return block
    const children = (root.children ?? []).map(anchored)
    return { ...block, content: { root: { ...root, children } } as unknown as typeof block.content }
  }
  const intro = content.intro.map(anchorBlock)
  const outro = content.outro.map(anchorBlock)
  return { content: { ...content, intro, outro }, headings }
}

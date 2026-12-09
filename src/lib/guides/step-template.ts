// La plantilla de una guía de misión nueva: Torre prepara los textos y las capturas antes y
// solo tiene que pegarlos, como hacía en Squarespace. Los huecos que no usa se quitan al
// publicar, para que una misión corta no le obligue a borrar pasos a mano.

/** Cuántos pasos trae una guía de misión nueva. */
export const TEMPLATE_STEP_COUNT = 15

/** Lo que trae cada paso de la plantilla: un texto y dos capturas. */
export const TEMPLATE_STEP_BLOCKS = ['richText', 'image', 'image'] as const

type TemplateBlock = { blockType: (typeof TEMPLATE_STEP_BLOCKS)[number] }
type TemplateStep = { blockType: 'step'; body: TemplateBlock[] }

/**
 * El contenido de una guía de misión nueva: pasos vacíos con su texto y sus dos capturas.
 * Sin ids: Payload los pone al crear las filas.
 */
export function questStepTemplate(): TemplateStep[] {
  return Array.from({ length: TEMPLATE_STEP_COUNT }, () => ({
    blockType: 'step',
    body: TEMPLATE_STEP_BLOCKS.map((blockType) => ({ blockType })),
  }))
}

type LexicalNode = { type?: unknown; text?: unknown; children?: unknown }

/**
 * Si un texto enriquecido no dice nada: sin estado, o solo párrafos vacíos, saltos de línea
 * y espacios. Un nodo sin hijos que no sea texto (una imagen, una línea) cuenta como contenido.
 */
export function isBlankRichText(content: unknown): boolean {
  const root = (content as { root?: LexicalNode } | null | undefined)?.root
  if (!root) return true
  const blank = (node: LexicalNode): boolean => {
    if (Array.isArray(node.children)) return (node.children as LexicalNode[]).every(blank)
    if (node.type === 'text' || node.type === 'tab') return !String(node.text ?? '').trim()
    return node.type === 'linebreak'
  }
  return blank(root)
}

type BodyBlock = { blockType?: unknown }
type Fields = Record<string, unknown>

/** Un bloque de dentro de un paso que se quedó como hueco de la plantilla. */
function isEmptySlot(block: BodyBlock): boolean {
  const fields = block as Fields
  if (block.blockType === 'image') return fields.image == null
  if (block.blockType === 'richText') return isBlankRichText(fields.content)
  return false
}

/**
 * Quita de los pasos los textos y las capturas vacíos, y luego los pasos que se quedan sin
 * nada (ni bloques ni posición) por eso. Un paso que ya estaba vacío y los bloques de fuera
 * de los pasos no se tocan.
 */
export function withoutEmptySteps<T extends BodyBlock>(body: T[]): T[] {
  return body.flatMap((block) => {
    if (block.blockType !== 'step') return [block]
    const step = block as Fields
    const inner = Array.isArray(step.body) ? (step.body as BodyBlock[]) : []
    const kept = inner.filter((child) => !isEmptySlot(child))
    const emptied = inner.length > 0 && kept.length === 0
    if (emptied && step.x == null && step.y == null) return []
    return [kept.length === inner.length ? block : { ...block, body: kept }]
  })
}

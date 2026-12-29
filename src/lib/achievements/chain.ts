// La cadena de un logro al final de la guía de una de sus misiones (DESIGN.md, Achievement chain):
// las misiones que van antes y después de la suya, y si con ella se acaba el logro. Código puro.
import { questCards, type QuestRow, splitPaths } from './page'

export interface ChainQuest {
  title: string
  /** Su guía publicada; sin ella, o en la de esta página, sin enlace. */
  href?: string
}

export interface QuestChain {
  /** Las que se ven: cinco como mucho, con la de esta guía entre ellas. */
  quests: ChainQuest[]
  /** El lugar de la de esta guía en `quests`. */
  current: number
}

/** Las que caben en una línea en el escritorio, y las que se leen de un vistazo en el móvil. */
const VISIBLE = 5

/**
 * Las filas del logro en el orden de quien hace esta misión: si está en una vía, las comunes y las
 * de su vía; si no, todas. Null si la misión no está en ninguna.
 */
export function chainRows(
  rows: QuestRow[],
  names: string[],
  questId: number,
): { rows: QuestRow[]; index: number } | null {
  const { common, paths } = splitPaths(rows, names)
  const has = (row: QuestRow) => row.quests.some((quest) => quest.id === questId)
  const path = common.some(has) ? undefined : paths.find((one) => one.rows.some(has))
  const all = path ? [...common, ...path.rows] : rows
  const index = all.findIndex(has)
  return index < 0 ? null : { rows: all, index }
}

/** Las filas que se ven: la anterior, la de esta guía y las tres que siguen, si las hay. */
export function chainWindow<T>(rows: T[], index: number): { rows: T[]; index: number } {
  const from = Math.max(0, Math.min(index - 1, rows.length - VISIBLE))
  return { rows: rows.slice(from, from + VISIBLE), index: index - from }
}

/** La cadena que se pinta, con el enlace a la guía publicada de cada misión. */
export function questChain(
  { rows, index }: { rows: QuestRow[]; index: number },
  guideByQuest: Map<number, { slug: string }>,
): QuestChain {
  return {
    quests: questCards(rows, guideByQuest, new Map()).map(({ title, href }, at) => ({
      title,
      ...(href && at !== index && { href }),
    })),
    current: index,
  }
}

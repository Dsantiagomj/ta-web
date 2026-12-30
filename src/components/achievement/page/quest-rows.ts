// Las misiones de la página de un logro que cuentan ahora: las comunes y, con vías, las de la que está
// elegida. Lo comparten las islas de Premium (achievement-progress.ts y guide-who.ts).

import {
  joinQuestMarks,
  parseQuestMark,
  type QuestMark,
} from '@/lib/checklists/progress/quest-mark'

/** La vía elegida; sin vías, ninguna. */
export const chosenPath = (page: ParentNode) =>
  [...page.querySelectorAll<HTMLInputElement>('[data-seg="via"] input')].find((way) => way.checked)
    ?.value

export function questRows(page: ParentNode): HTMLElement[] {
  const path = chosenPath(page)
  return [...page.querySelectorAll<HTMLElement>('.lo-quest')].filter(
    (row) => row.dataset.path === undefined || row.dataset.path === path,
  )
}

/** Lo que se puede marcar de esas filas: una sin misión del juego no cuenta. */
export const rowMarks = (page: ParentNode): QuestMark[] =>
  questRows(page).flatMap((row) => (row.dataset.q ? [parseQuestMark(row.dataset.q)] : []))

/** Si basta con una: las de las órdenes de una ciudad. */
export const isChoice = (page: ParentNode): boolean => page.querySelector('[data-choice]') !== null

/** Todas en una sola marca, la del botón del final. */
export const pageMark = (page: ParentNode): string | undefined =>
  joinQuestMarks(questRows(page).map((row) => row.dataset.q))

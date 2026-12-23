// Lo que marca una fila o una guía en el progreso: una misión, varias alternativas (vale
// cualquiera, la misión de clase) o varias que el juego pide todas («El safari de almas», una
// fila y una guía para cuatro misiones). Sin dependencias: lo usan el servidor, que lo escribe en
// `data-q` y `data-qdone`, y las islas que lo leen (quest-done-island.ts, team-island.ts).

export interface QuestMark {
  ids: readonly number[]
  /** Las pide todas: está hecha solo con todas. Sin ello, son alternativas. */
  all: boolean
}

type IsDone = (id: number) => boolean

/** «12 34», alternativas; «12+34», todas. Sin misiones, nada. */
export const questMarkAttr = (ids: readonly number[] | undefined, all = false) =>
  ids && ids.length > 0 ? ids.join(all ? '+' : ' ') : undefined

export const parseQuestMark = (value: string): QuestMark => ({
  ids: value
    .split(/[ +]/)
    .filter(Boolean)
    .map(Number)
    .filter((id) => Number.isInteger(id)),
  all: value.includes('+'),
})

export const isMarkDone = ({ ids, all }: QuestMark, isDone: IsDone) =>
  ids.length > 0 && (all ? ids.every(isDone) : ids.some(isDone))

/**
 * Lo que cambia al pulsar: sin hacer, la primera de unas alternativas o las que falten de las que
 * van todas (las que ya estaban no se tocan); hecha, se desmarcan todas las hechas.
 */
export function markChange(mark: QuestMark, isDone: IsDone): { on: boolean; ids: number[] } {
  if (isMarkDone(mark, isDone)) return { on: false, ids: mark.ids.filter(isDone) }
  return {
    on: true,
    ids: mark.all ? mark.ids.filter((id) => !isDone(id)) : mark.ids.slice(0, 1),
  }
}

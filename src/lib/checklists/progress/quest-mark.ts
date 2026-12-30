// Lo que marca una fila, una guía o un logro en el progreso: una misión, varias alternativas (vale
// cualquiera, la misión de clase) o varias que van todas («El safari de almas», una fila y una guía
// para cuatro misiones; todas las de un logro). Sin dependencias: lo usan el servidor, que lo escribe
// en `data-q` y `data-qdone`, y las islas que lo leen (quest-done-island.ts, team-island.ts).

export interface QuestMark {
  ids: readonly number[]
  /** Lo que hay que hacer, en orden: de cada fila basta una de sus misiones. */
  rows: readonly (readonly number[])[]
}

type IsDone = (id: number) => boolean

/** «12 34», alternativas; «12+34», todas. Sin misiones, nada. */
export const questMarkAttr = (ids: readonly number[] | undefined, all = false) =>
  ids && ids.length > 0 ? ids.join(all ? '+' : ' ') : undefined

/** Las filas que valen con las mismas misiones, una vez: los finales de una misión (cityQuestIds). */
export const distinctRows = (rows: readonly (readonly number[])[]) =>
  rows.filter(
    (ids, at) =>
      rows.findIndex((own) => own.length === ids.length && own.every((id) => ids.includes(id))) ===
      at,
  )

/** Varias marcas en una, que las pide todas: «12 34» y «56», «12 34+56». */
export const joinQuestMarks = (marks: readonly (string | undefined)[]) =>
  distinctRows(parseQuestMark(marks.filter(Boolean).join('+')).rows)
    .map((ids) => ids.join(' '))
    .join('+') || undefined

export function parseQuestMark(value: string): QuestMark {
  const rows = value
    .split('+')
    .map((row) =>
      row
        .split(' ')
        .filter(Boolean)
        .map(Number)
        .filter((id) => Number.isInteger(id)),
    )
    .filter((row) => row.length > 0)
  return { ids: rows.flat(), rows }
}

export const isMarkDone = ({ rows }: QuestMark, isDone: IsDone) =>
  rows.length > 0 && rows.every((row) => row.some(isDone))

/**
 * Lo que cambia al pulsar: sin hacer, la primera misión de cada fila que falte (las hechas no se
 * tocan); hecha, se desmarcan todas las hechas.
 */
export function markChange(mark: QuestMark, isDone: IsDone): { on: boolean; ids: number[] } {
  if (isMarkDone(mark, isDone)) return { on: false, ids: mark.ids.filter(isDone) }
  return { on: true, ids: mark.rows.filter((row) => !row.some(isDone)).map((row) => row[0]!) }
}

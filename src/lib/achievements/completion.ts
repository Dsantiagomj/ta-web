// Qué logros tiene completos un personaje, para el índice de metalogros. No hay un dato nuevo:
// un logro está completo cuando sus misiones lo están en el progreso de siempre
// (src/lib/checklists/progress/quest-done.ts). Sin dependencias, porque lo usan el servidor,
// que escribe las misiones de cada logro en la página, y la isla que las lee en el navegador.

/**
 * Las misiones de DofusDB de una fila: una, varias alternativas (la misión de clase) o varias
 * que el juego pide todas (`all`, «El safari de almas» de Trofeo de caza).
 */
type Row = readonly number[] | { all: readonly number[] }

/** Lo que la página sabe de un logro para saber si está completo. */
export interface AchievementRows {
  /** Sus filas de misiones (achievementRowsAttr). Sin misiones, nada. */
  rows?: string
  /**
   * Pide algo que el progreso no sabe (un objeto, un nivel, otro logro), o no se sabe todo lo
   * que pide: se ve cuántas de sus misiones están hechas, pero nunca que esté completo.
   */
  more?: boolean
}

const part = (rows: readonly Row[]) =>
  rows.map((row) => ('all' in row ? row.all.join('+') : row.join(','))).join(' ')

/**
 * Las filas de un logro en un atributo: «208 209,210» son dos filas, la segunda de
 * alternativas; «209+210» las pide las dos. Con vías, las comunes y luego cada vía tras una
 * barra: «208|209 211|210 212».
 */
export function achievementRowsAttr(
  common: readonly Row[],
  paths: readonly (readonly Row[])[],
): string | undefined {
  return [common, ...paths].map(part).join('|') || undefined
}

export type IsDone = (questId: number) => boolean

/** Las misiones que nombra una fila de achievementRowsAttr, para pedir lo que hizo cada uno. */
export const questsInRows = (rows: string): number[] => (rows.match(/\d+/g) ?? []).map(Number)

const rowDone = (row: string, isDone: IsDone) =>
  row.includes('+')
    ? row.split('+').every((id) => isDone(Number(id)))
    : row.split(',').some((id) => isDone(Number(id)))

/**
 * Cuántas filas de un logro están hechas. Una fila de alternativas, con cualquiera de ellas;
 * una que las pide todas, solo con todas.
 * Con vías cuentan las comunes y las de una sola, la que va más avanzada: en el juego se
 * termina una, así que mezclar misiones de dos no lo completa.
 */
export function achievementProgress(rows: string, isDone: IsDone): { done: number; total: number } {
  const [common, ...paths] = rows.split('|').map((value) => {
    const list = value.split(' ').filter(Boolean)
    return { done: list.filter((row) => rowDone(row, isDone)).length, total: list.length }
  })
  const best = paths.reduce(
    (a, b) => (b.done * a.total > a.done * b.total ? b : a),
    paths[0] ?? { done: 0, total: 0 },
  )
  return { done: common!.done + best.done, total: common!.total + best.total }
}

/** Si el personaje completó el logro. Uno que pide algo más que misiones, nunca: no se sabe. */
export function isAchievementDone({ rows, more }: AchievementRows, isDone: IsDone): boolean {
  if (!rows || more) return false
  const { done, total } = achievementProgress(rows, isDone)
  return done === total
}

/**
 * Los logros completos de un metalogro. Solo cuentan los que se saben solo con sus misiones;
 * por eso «3 de 3» no es «Completo» si el metalogro tiene otros que no cuentan.
 */
export function zoneProgress(
  achievements: readonly AchievementRows[],
  isDone: IsDone,
): { done: number; total: number; complete: boolean } {
  const counted = achievements.filter(({ rows, more }) => rows && !more)
  const done = counted.filter((achievement) => isAchievementDone(achievement, isDone)).length
  const total = counted.length
  return { done, total, complete: total > 0 && done === total && total === achievements.length }
}

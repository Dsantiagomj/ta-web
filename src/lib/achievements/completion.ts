// Qué logros tiene completos un personaje, para el índice de metalogros. No hay un dato nuevo:
// un logro está completo cuando sus misiones lo están en el progreso de siempre
// (src/lib/checklists/progress/quest-done.ts). Sin dependencias, porque lo usan el servidor,
// que escribe las misiones de cada logro en la página, y la isla que las lee en el navegador.

import type { QuestMark } from '@/lib/checklists/progress/quest-mark'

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

/** Las filas de unas misiones comunes o de una vía, y cuántas están hechas. */
const partProgress = (value: string, isDone: IsDone) => {
  const rows = value.split(' ').filter(Boolean)
  return { rows, done: rows.filter((row) => rowDone(row, isDone)).length, total: rows.length }
}

/** Las comunes y la vía que va más avanzada; sin empezar ninguna, la primera. */
function bestWay(value: string, isDone: IsDone) {
  const [common, ...paths] = value.split('|').map((part) => partProgress(part, isDone))
  const best = paths.reduce(
    (a, b) => (b.done * a.total > a.done * b.total ? b : a),
    paths[0] ?? { rows: [], done: 0, total: 0 },
  )
  return { common: common!, best }
}

/**
 * Lo que hay que marcar para tener hechas sus misiones: las comunes y, con vías, las de la que va más
 * avanzada (achievementProgress).
 */
export function achievementMark(rows: string, isDone: IsDone): QuestMark {
  const { common, best } = bestWay(rows, isDone)
  const marks = [...common.rows, ...best.rows].flatMap((row) =>
    row.split('+').map((ids) => ids.split(',').map(Number)),
  )
  return { ids: marks.flat(), rows: marks }
}

/**
 * Cuántas filas de un logro están hechas. Una fila de alternativas, con cualquiera de ellas;
 * una que las pide todas, solo con todas.
 * Con vías cuentan las comunes y las de una sola, la que va más avanzada: en el juego se
 * termina una, así que mezclar misiones de dos no lo completa.
 */
export function achievementProgress(rows: string, isDone: IsDone): { done: number; total: number } {
  const { common, best } = bestWay(rows, isDone)
  return { done: common.done + best.done, total: common.total + best.total }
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

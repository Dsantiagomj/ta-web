// La parte pura de la isla del Planificador (PREM-10): el recuento de cada Dofus y los textos con
// plural; lo que se guarda por personaje está en state.ts. Sin DOM, para probarla sin navegador.

import type { PlannerData } from '../types'
import { plannerStrings as s } from './strings'

export * from './state'

/** `?dofus=<slug>`: lo añade a los elegidos si es de una guía publicada y aún no está. */
export function mergePicks(picks: string[], slug: string | null, known: string[]): string[] {
  if (!slug || picks.includes(slug) || !known.includes(slug)) return picks
  return [...picks, slug]
}

/** Cuántas filas tiene un Dofus y cuántas faltan: una fila de alternativas vale con cualquiera. */
export function dofusLeft(rows: number[][], isDone: (id: number) => boolean) {
  return { rows: rows.length, left: rows.filter((row) => !row.some(isDone)).length }
}

/** Sin misiones (un Dofus de paso a paso), nada: «Completo» diría algo que no es. */
export const leftLabel = ({ rows, left }: { rows: number; left: number }) =>
  rows === 0 ? '' : left > 0 ? s.pick.left(left, rows) : s.pick.complete

/** Las misiones hechas de los Dofus elegidos, en su orden y sin repetir. */
export function doneInPicked(
  data: PlannerData,
  picks: string[],
  isDone: (id: number) => boolean,
): number[] {
  const out: number[] = []
  for (const dofus of data.dofus) {
    if (!picks.includes(dofus.slug)) continue
    for (const id of dofus.rows.flat()) if (isDone(id) && !out.includes(id)) out.push(id)
  }
  return out
}

/** «A, B y C». */
export const joinList = (names: string[]) =>
  names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')}${s.and}${names.at(-1)}`

export const plural = (n: number, [one, many]: readonly [string, string]) =>
  `${n} ${n === 1 ? one : many}`

/** «1 misión», «3 misiones». */
export const questCount = (n: number) => plural(n, s.route.quest)

/**
 * El resumen de la ruta: las cifras con su plural; `saved` es null si no se ahorra nada y
 * `dungeons` (las de «Antes de empezar» que faltan) solo está si hay alguna.
 */
export function summaryParts(route: {
  total: number
  stops: number
  saved: number
  dungeons?: number
}) {
  return {
    quests: questCount(route.total),
    stops: plural(route.stops, s.route.stopWord),
    saved: route.saved > 0 ? plural(route.saved, s.route.run) : null,
    ...(route.dungeons ? { dungeons: plural(route.dungeons, s.route.dungeon) } : {}),
  }
}

/** «Mazmorra del Bwork» → «Bwork». */
export const shortDungeon = (name: string) => name.replace(/^Mazmorra (del |de la |de los )?/, '')

/** La clave de una mazmorra hecha: sus misiones (sin importar el orden) y su ID. */
export const runId = (quests: number[], dungeon: number) =>
  `${[...quests].sort((a, b) => a - b).join('+')}@${dungeon}`

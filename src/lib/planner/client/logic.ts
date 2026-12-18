// La parte pura de la isla del Planificador (PREM-10): lo que se guarda por personaje, el
// recuento de cada Dofus y los textos con plural. Sin DOM, para probarla sin navegador.

import type { PlannerData } from '../types'
import { plannerStrings as s } from './strings'

export const PLANNER_KEY = 'ta-web:planner'

/** La clave del navegador: una por personaje, o la suelta si la cuenta no tiene personajes. */
export const plannerKey = (characterId?: string | null) =>
  characterId ? `${PLANNER_KEY}:${characterId}` : PLANNER_KEY

/** Lo que el navegador guarda: los Dofus elegidos (slugs) y las mazmorras ya hechas. */
export type PlannerState = { picks: string[]; runs: string[] }

const strings = (value: unknown): string[] =>
  Array.isArray(value) ? value.filter((item): item is string => typeof item === 'string') : []

/** Lee lo guardado; lo que no tenga forma vale como vacío. */
export function parseState(text: string | null): PlannerState {
  try {
    const raw: unknown = JSON.parse(text ?? 'null')
    if (typeof raw !== 'object' || raw === null) return { picks: [], runs: [] }
    const { picks, runs } = raw as Record<string, unknown>
    return { picks: strings(picks), runs: strings(runs) }
  } catch {
    return { picks: [], runs: [] }
  }
}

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
  names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')} y ${names.at(-1)}`

const plural = (n: number, [one, many]: readonly [string, string]) => `${n} ${n === 1 ? one : many}`

/** «1 misión», «3 misiones». */
export const questCount = (n: number) => plural(n, s.route.quest)

/** El resumen de la ruta: las tres cifras con su plural; `saved` es null si no se ahorra nada. */
export function summaryParts(route: { total: number; stops: number; saved: number }) {
  return {
    quests: questCount(route.total),
    stops: plural(route.stops, s.route.stopWord),
    saved: route.saved > 0 ? plural(route.saved, s.route.run) : null,
  }
}

/** «Mazmorra del Bwork» → «Bwork». */
export const shortDungeon = (name: string) => name.replace(/^Mazmorra (del |de la |de los )?/, '')

/** La clave de una mazmorra hecha: sus misiones (sin importar el orden) y su ID. */
export const runId = (quests: number[], dungeon: number) =>
  `${[...quests].sort((a, b) => a - b).join('+')}@${dungeon}`

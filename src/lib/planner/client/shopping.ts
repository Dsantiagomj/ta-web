// La lista de compras del Planificador (PREM-11): lo que piden las guías de las misiones que
// quedan en la ruta, sumado, y lo que el personaje ya tiene. Sin DOM, para probarla sin navegador.

import type { PlannerData, PlannerItem, Route } from '../types'
import { plannerStrings as s } from './strings'

/** Una misión de la ruta que pide el objeto, con lo que pide y la parada en que está. */
export type ShopUse = { quest: number; quantity: number | null; stop: number }

export type ShopRow = {
  item: PlannerItem
  /** La primera parada de la ruta que lo pide. */
  stop: number
  /** Lo que piden todas juntas; null si ninguna dice cuántos. */
  total: number | null
  /** Cuántos hay que tener: el total, o uno cuando nadie dice cuántos. */
  need: number
  /** Los que ya tiene, sin pasar de `need`. */
  have: number
  uses: ShopUse[]
  /** Los paréntesis de las notas, sin repetir. */
  details: string[]
}

type Draft = {
  item: PlannerItem
  stop: number
  spent: number
  held: number
  counted: boolean
  uses: ShopUse[]
  details: string[]
}

/**
 * Una fila por objeto, en el orden de la ruta. Un objeto que se gasta suma lo que pide cada
 * misión; uno que solo hay que tener (`held`) vale lo que pida la que más. Solo cuentan las
 * misiones que están en la ruta, así que una hecha ya no aparece.
 */
export function shoppingList(
  data: PlannerData,
  route: Route,
  owned: Record<string, number>,
): ShopRow[] {
  const drafts = new Map<number, Draft>()
  route.stops.forEach((stop, index) => {
    for (const { id } of stop.quests) {
      for (const need of data.quests[String(id)]?.needs ?? []) {
        const item = data.items[String(need.item)]
        if (!item) continue
        let draft = drafts.get(item.id)
        if (!draft) {
          draft = { item, stop: index, spent: 0, held: 0, counted: false, uses: [], details: [] }
          drafts.set(item.id, draft)
        }
        draft.uses.push({ quest: id, quantity: need.quantity, stop: index })
        if (need.quantity !== null) {
          draft.counted = true
          if (need.held) draft.held = Math.max(draft.held, need.quantity)
          else draft.spent += need.quantity
        }
        if (need.detail && !draft.details.includes(need.detail)) draft.details.push(need.detail)
      }
    }
  })
  return [...drafts.values()].map((draft) => {
    const total = draft.counted ? draft.spent + draft.held : null
    const need = total ?? 1
    const have = Math.min(owned[String(draft.item.id)] ?? 0, need)
    return {
      item: draft.item,
      stop: draft.stop,
      total,
      need,
      have,
      uses: draft.uses,
      details: draft.details,
    }
  })
}

export const isGot = (row: ShopRow) => row.have >= row.need

/** Lo que aún falta conseguir. */
export const missingRows = (rows: ShopRow[]) => rows.filter((row) => !isGot(row))

/** Cuántas misiones de la ruta piden algo. */
export const questsAsking = (rows: ShopRow[]) =>
  new Set(rows.flatMap((row) => row.uses.map((use) => use.quest))).size

/** El texto de «Copiar lo que falta»: el título y una línea por objeto con lo que falta. */
export function shopListText(rows: ShopRow[], character: string | null): string {
  const lines = missingRows(rows).map((row) =>
    row.total === null ? row.item.name : `${row.total - row.have} × ${row.item.name}`,
  )
  return [s.shop.copyTitle(character), ...lines].join('\n')
}

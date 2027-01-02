// Deshacer un cambio de «Mi equipo». Va aparte de quest-done.ts, que cargan todas las checklists:
// su JavaScript está al límite del presupuesto y esto solo lo usa team-island.ts.

import { forget, ownEntry, putEntry, type Progress } from './store'

/** Un cambio de varias misiones: cuáles, el progreso de antes y como quedó. */
export interface QuestChange {
  ids: readonly number[]
  before: Progress
  marked: Progress
}

/**
 * Deshace `change`: cada misión vuelve a como estaba (hecha, a medias o sin nada), con el paso que
 * se desmarcó con ella, y lo demás no se toca. Lleva la hora de ahora, para ganar en los otros
 * dispositivos.
 */
export function restoreQuests(
  p: Progress,
  { ids, before, marked }: QuestChange,
  now: number,
): Progress {
  const next = { ...p, quests: { ...p.quests }, steps: { ...p.steps } }
  for (const id of ids) {
    const key = String(id)
    const original = ownEntry(before.quests, key)
    if (!original) {
      delete next.quests[key]
      forget(next, 'quests', [key], now)
      continue
    }
    putEntry(next.quests, key, { ...original, at: now })
    const step = original.by?.s
    const old = step ? ownEntry(before.steps, step) : undefined
    const left = step ? ownEntry(marked.steps, step) : undefined
    if (!step || !old || old === left) continue
    if (ownEntry(p.steps, step)?.at === left?.at) putEntry(next.steps, step, { ...old, at: now })
  }
  return next
}

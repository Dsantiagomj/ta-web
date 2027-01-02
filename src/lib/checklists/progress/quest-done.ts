// Una misión marcada como hecha fuera de una checklist (QUEST-1, S16): desde su guía, su página
// de logro o una guía de Dofus. Es la misma entrada que escriben las checklists, en el mismo
// progreso: marcada aquí, sale hecha en toda checklist que la lleve, y al revés. Sin checklist
// no hay paso al que apuntar: la entrada va sin `by`, y toda checklist la lee como hecha en ella
// (engine.ts, questState).

import { forget, ownEntry, putEntry, type Progress } from './store'

/** Si la misión está hecha. Una que se quedó a medias (`o`, una parada) no lo está. */
export const isQuestDone = (p: Progress, id: number) => ownEntry(p.quests, String(id))?.o === 'done'

/**
 * Marca o desmarca una misión como hecha; devuelve el progreso nuevo, o el mismo si no cambia
 * nada. Una misión a medias no se desmarca desde aquí. Desmarcar deja marca de borrado, para
 * que la sincronización la borre también en los otros dispositivos, y desmarca el paso de la
 * checklist que la marcó, como al desmarcarla en esa checklist.
 */
export function markQuest(p: Progress, id: number, on: boolean, now: number): Progress {
  const key = String(id)
  const own = ownEntry(p.quests, key)
  if ((own?.o === 'done') === on) return p
  const next: Progress = { ...p, quests: { ...p.quests } }
  if (on) {
    putEntry(next.quests, key, { o: 'done', at: now })
    return next
  }
  delete next.quests[key]
  forget(next, 'quests', [key], now)
  const step = own!.by?.s
  if (step && ownEntry(p.steps, step)?.done) {
    next.steps = { ...p.steps }
    putEntry(next.steps, step, { done: false, at: now })
  }
  return next
}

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

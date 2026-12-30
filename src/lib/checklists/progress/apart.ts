// Cada checklist por su lado: lo hecho en una sale en las demás solo con Premium. El motor
// (engine.ts) no lo sabe: trabaja siempre sobre un progreso con una entrada por misión. Sin Premium
// recibe la vista de su checklist (`apartView`), y lo que cambia se guarda aparte, con la clave
// «<ID de la checklist>:<misión>», para que la misma misión pueda estar hecha en una y no en otra.
//
// `until` es hasta cuándo compartió esta persona (shared-until.ts): infinito con Premium. Lo que se
// marcó hasta entonces sigue hecho en todas: dejar de compartir no quita nada. Lo desmarcado después
// en una deja su marca de borrado con la misma clave, y solo la mira esa checklist.
import type { ChecklistModel } from './engine'
import type { ProgressChange } from './follow'
import { staysOff } from './shared-until'
import { emptyGone, ownEntry, putEntry, type Progress } from './store'

/** Lo que la checklist `id` ve del progreso. Con Premium, todo, tal cual. */
export function apartView(p: Progress, id: number, until: number): Progress {
  if (until === Infinity) return p
  const prefix = `${id}:`
  const mine = <T>(map: Record<string, T> = {}) =>
    Object.entries(map).flatMap(([key, value]): [string, T][] =>
      key.startsWith(prefix) ? [[key.slice(prefix.length), value]] : [],
    )
  const gone = Object.fromEntries(mine(p.gone?.quests))
  const quests: Progress['quests'] = {}
  for (const [key, entry] of Object.entries(p.quests)) {
    if (key.includes(':')) continue
    // Sin checklist (una guía, lo importado) o con el id antiguo de una, es de todas.
    const c = entry.by?.c
    if (typeof c === 'number' && c !== id && entry.at > until) continue
    if (staysOff(ownEntry(gone, key) ?? 0, entry.at, until)) continue
    putEntry(quests, key, entry)
  }
  for (const [key, entry] of mine(p.quests)) putEntry(quests, key, entry)
  return { ...p, quests, ...(p.gone && { gone: { ...p.gone, quests: gone } }) }
}

/** `change`, escrito para la vista de la checklist `m`, sobre el progreso guardado. */
export function apart(m: ChecklistModel, until: () => number, change: ProgressChange) {
  return (p: Progress, now: number): Progress => {
    const view = apartView(p, m.id, until())
    const next = change(view, now)
    if (view === p) return next
    if (next === view) return p
    const quests = { ...p.quests }
    for (const id of Object.keys(view.quests)) {
      if (!Object.hasOwn(next.quests, id)) delete quests[`${m.id}:${id}`]
    }
    for (const [id, entry] of Object.entries(next.quests)) {
      if (entry !== ownEntry(view.quests, id)) putEntry(quests, `${m.id}:${id}`, entry)
    }
    // Los pasos de las demás no se tocan: con una misión compartida, el motor desmarca también el
    // paso que la apuntó.
    const steps = { ...p.steps }
    for (const id of m.index.keys()) {
      const step = ownEntry(next.steps, id)
      if (step) putEntry(steps, id, step)
      else delete steps[id]
    }
    const out: Progress = { ...next, quests, steps }
    if (next.gone) {
      const gone = { ...(p.gone ?? emptyGone()).quests }
      for (const [id, at] of Object.entries(next.gone.quests)) {
        if (at === ownEntry(view.gone?.quests, id)) continue
        // Siempre después de la compartida, aunque la marcara un aparato con el reloj adelantado, y por
        // más de un milisegundo, que es lo que deja juntarla (`staysOff`).
        const shared = ownEntry(p.quests, id)?.at ?? 0
        putEntry(gone, `${m.id}:${id}`, Math.max(at, shared + 2))
      }
      const goneSteps = { ...(p.gone ?? emptyGone()).steps }
      for (const [id, at] of Object.entries(next.gone.steps)) {
        if (m.index.has(id)) putEntry(goneSteps, id, at)
      }
      out.gone = { ...next.gone, quests: gone, steps: goneSteps }
    }
    return out
  }
}

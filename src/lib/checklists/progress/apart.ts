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
import { emptyGone, forget, ownEntry, putEntry, type Progress, type QuestEntry } from './store'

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
    const off = ownEntry(gone, key) ?? 0
    if (off > until && off >= entry.at) continue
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
        if (at !== ownEntry(view.gone?.quests, id)) putEntry(gone, `${m.id}:${id}`, at)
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

const reach = ({ o }: QuestEntry) => (o === 'done' ? Number.MAX_SAFE_INTEGER : o)

/**
 * Al tener Premium: lo que cada checklist guardó aparte pasa a ser de todas. Entre dos, la que llegó
 * más lejos. Lo compartido de antes que después quitó la checklist que lo marcó se va también, o
 * volvería sin que nadie lo hiciera; lo que quitó otra se queda. Sin nada que juntar, el mismo
 * progreso.
 *
 * Nada lleva la hora de ahora: cada aparato junta lo suyo cuando se abre, y uno atrasado le ganaría a
 * lo que ya se desmarcó con Premium en otro. Lo juntado conserva la hora de su marca, que comparte con
 * su paso, y lo que se retira deja la suya más uno: salga de donde salga, da lo mismo.
 */
export function joinAll(p: Progress): Progress {
  const next: Progress = { ...p, quests: { ...p.quests } }
  const retire = (key: string, { at }: QuestEntry) => {
    delete next.quests[key]
    forget(next, 'quests', [key], at + 1)
  }
  for (const [key, at] of Object.entries(p.gone?.quests ?? {})) {
    const [c, id] = key.split(':')
    const entry = id === undefined ? undefined : ownEntry(p.quests, id)
    // Con un milisegundo de diferencia es lo que dejó juntarla, no alguien que la quitó.
    if (entry && at > entry.at + 1 && entry.by?.c === Number(c)) retire(id!, entry)
  }
  const found = new Map<string, QuestEntry[]>()
  for (const [key, entry] of Object.entries(p.quests)) {
    if (!key.includes(':')) continue
    const id = key.slice(key.indexOf(':') + 1)
    found.set(id, [...(found.get(id) ?? []), entry])
    retire(key, entry)
  }
  for (const [id, entries] of found) {
    const was = ownEntry(next.quests, id)
    const all = was ? [was, ...entries] : entries
    const best = all.reduce((a, b) => ((reach(b) - reach(a) || b.at - a.at) > 0 ? b : a))
    // Una que llegó menos lejos no puede ganarle por más nueva al mezclar con otro aparato.
    const less = Math.max(...all.filter((entry) => reach(entry) < reach(best)).map(({ at }) => at))
    const at = less >= best.at ? less + 1 : best.at
    // Quitada con Premium después de esas marcas: sigue quitada.
    if ((ownEntry(p.gone?.quests, id) ?? 0) <= at) putEntry(next.quests, id, { ...best, at })
  }
  return next.gone === p.gone ? p : next
}

/** Lo que hasta `until` era de todas las checklists, sin checklist: así lo sigue siendo con otra hora. */
export function keepShared(p: Progress, until: number): Progress {
  if (until === Infinity) return p
  const quests = Object.entries(p.quests).map(([key, entry]): [string, QuestEntry] =>
    key.includes(':') || entry.at > until ? [key, entry] : [key, { o: entry.o, at: entry.at }],
  )
  return { ...p, quests: Object.fromEntries(quests) }
}

/**
 * Lo que la copia `backup` tenía quitado solo en una checklist, otra vez quitado en `restored`: al
 * restaurar, lo compartido vuelve con la hora de ahora y le ganaría.
 */
export function keepApart(restored: Progress, backup: Progress, until: number): Progress {
  const next = { ...restored }
  for (const [key, at] of Object.entries(backup.gone?.quests ?? {})) {
    const id = key.includes(':') ? key.slice(key.indexOf(':') + 1) : ''
    const was = ownEntry(backup.quests, id)
    const now = ownEntry(restored.quests, id)
    if (was && now && at > until && at >= was.at && !ownEntry(restored.quests, key)) {
      forget(next, 'quests', [key], Math.max(at, now.at))
    }
  }
  return next
}

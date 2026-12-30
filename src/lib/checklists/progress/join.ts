// Lo que hace falta con lo que cada checklist guardó aparte (apart.ts) al tener Premium y al restaurar
// una copia. En su archivo para que no baje con la página de una checklist, justa de su presupuesto de
// JavaScript.
import { offAt, staysOff } from './shared-until'
import { forget, ownEntry, putEntry, type Progress, type QuestEntry } from './store'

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
 *
 * `kept`: lo de hasta esa hora puede no estar en la cuenta porque se eligió no subirlo. Lo que sale de
 * ahí no la pasa, que es lo que lo haría subir (`captureUnsent`).
 */
export function joinAll(p: Progress, kept = -1): Progress {
  const next: Progress = { ...p, quests: { ...p.quests } }
  const retire = (key: string, { at }: QuestEntry) => {
    delete next.quests[key]
    forget(next, 'quests', [key], at > kept ? at + 1 : Math.min(at + 1, kept))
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
    const at = less >= best.at && best.at > kept ? less + 1 : best.at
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
    if (was && now && staysOff(at, was.at, until) && !ownEntry(restored.quests, key)) {
      forget(next, 'quests', [key], offAt(at, now.at, until))
    }
  }
  return next
}

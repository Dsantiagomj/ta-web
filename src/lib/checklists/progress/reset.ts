// Los dos reinicios: el de una checklist, que respeta lo hecho en las demás, y el de todo el
// progreso. Bajan con su diálogo (reset-ui.ts), que casi nadie abre: las checklists van justas de su
// presupuesto de JavaScript.
import {
  copy,
  isSelf,
  markFinishedSteps,
  ownedInChecklist,
  questFinished,
  type ChecklistModel,
} from './engine'
import { legacySources } from './legacy-sources'
import { forget, GONE_KINDS, putEntry, type Progress } from './store'

export interface ResetChoice {
  steps: boolean
  prereqs: boolean
  owned: boolean
}

/**
 * Borra lo de esta checklist que se elija: sus pasos y las misiones que terminó, sus
 * prerrequisitos y los objetos de sus pasos y de sus prerrequisitos (`wholeKeys`: los de sus
 * Objetos). Lo de las demás checklists no se toca, así que los pasos con todo terminado en otra
 * siguen marcados. Con `alone` (sin Premium: `p` es la vista de esta checklist, apart.ts), se borran
 * todas las suyas, también las que se compartieron antes: aquí nada depende de las demás.
 */
export function resetChecklist(
  p: Progress,
  m: ChecklistModel,
  choice: ResetChoice,
  wholeKeys: string[],
  now: number,
  alone = false,
): Progress {
  const next = copy(p)
  if (choice.steps) {
    const route = new Set(m.steps.flatMap((step) => step.quests.map((quest) => String(quest.id))))
    // Borrados, como nunca tocados: los que otra checklist dejó con todo terminado vuelven a
    // quedar marcados (markFinishedSteps, al final).
    const ids = [...m.index.keys()]
    for (const id of ids) delete next.steps[id]
    forget(next, 'steps', ids, now)
    const left = Object.entries(next.quests)
      .filter(([id, entry]) =>
        entry.by && isSelf(m, entry.by.c) ? true : (alone || !entry.by) && route.has(id),
      )
      .map(([id]) => id)
    for (const id of left) delete next.quests[id]
    forget(next, 'quests', left, now)
  }
  if (choice.prereqs) {
    const left = Object.keys(next.prereqs).filter((key) => key.startsWith(`${m.id}:`))
    for (const key of left) delete next.prereqs[key]
    forget(next, 'prereqs', left, now)
  }
  if (choice.owned) {
    const whole = new Set(wholeKeys)
    const left = Object.keys(next.owned).filter((key) => ownedInChecklist(key, m, whole))
    for (const key of left) delete next.owned[key]
    forget(next, 'owned', left, now)
  }
  return choice.steps ? markFinishedSteps(next, m, now) : next
}

/** Cuántas misiones de esta checklist siguen hechas: tras reiniciarla, las terminadas fuera de ella. */
export function questsLeft(p: Progress, m: ChecklistModel): number {
  const route = new Set(m.steps.flatMap((step) => step.quests.map((quest) => quest.id)))
  return [...route].filter((id) => questFinished(p, m, id)).length
}

/**
 * Borra todo el progreso: el de todas las checklists, sus objetos y almas, y las misiones marcadas
 * desde una guía. Cada clave deja su marca de borrado, para que se borre también en la cuenta y en
 * los otros aparatos. `keys`: las claves del navegador; lo que silvestre-checklist dejó en ellas y
 * aún no se trajo queda como traído, o volvería al abrir su checklist.
 */
export function resetAll(p: Progress, keys: string[], now: number): Progress {
  const next: Progress = {
    v: 1,
    quests: {},
    steps: {},
    prereqs: {},
    owned: {},
    souls: {},
    migrated: { ...p.migrated },
    ...(p.gone && { gone: p.gone }),
  }
  for (const kind of GONE_KINDS) {
    for (const [key, entry] of Object.entries<number | { at: number }>(p[kind])) {
      // Lo marcado en otro aparato con el reloj adelantado no puede ganarle al borrado.
      const at = typeof entry === 'number' ? entry : entry.at
      forget(next, kind, [key], Math.max(now, at + 1))
    }
  }
  for (const source of keys.flatMap(legacySources)) {
    if (!next.migrated[source]) putEntry(next.migrated, source, now)
  }
  return next
}

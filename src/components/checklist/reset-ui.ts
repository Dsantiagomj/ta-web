// El diálogo «Reiniciar el progreso» de una checklist de pasos y de una de almas: cuenta lo que hay,
// reinicia lo elegido de esta checklist o, con su casilla, borra todo el progreso, y dice lo que de
// verdad pasó. Baja con import() al abrir el menú «⋯» (progress-shared.ts).
import { localStore, storedKeys } from '@/lib/browser-storage/storage'
import { activeCharacter, readCharacters } from '@/lib/checklists/progress/character'
import { ownedInChecklist, stepsDone, type ChecklistModel } from '@/lib/checklists/progress/engine'
import type { ProgressChange } from '@/lib/checklists/progress/follow'
import { legacyHeld } from '@/lib/checklists/progress/legacy-keys'
import { mergeProgress } from '@/lib/checklists/progress/merge'
import { questsLeft, resetAll, resetChecklist } from '@/lib/checklists/progress/reset'
import { resetSouls, soulsDone } from '@/lib/checklists/progress/souls'
import { emptyProgress, type Progress } from '@/lib/checklists/progress/store'
import type { SoulsIslandData } from '@/lib/checklists/souls'
import { fromEntries } from '@/lib/progress-sync/entries'
import { readState } from '@/lib/progress-sync/queue'
import { pullEntries } from '@/lib/progress-sync/transport'

import { progressDialog, safeStorage } from './progress-shared'
import { resetStrings as s } from './reset-strings'

/** Lo que pone la isla de la página. */
export interface ResetPage {
  progress(): Progress
  /** false si no se guardó; quien guarda ya dice por qué. */
  save(change: ProgressChange): boolean
  /** Con un personaje de solo ver lo dice y devuelve true: no hay nada que reiniciar. */
  refuse(): boolean
  toast(text: string): void
}

/** Lo que cambia de una checklist a otra. */
interface Parts {
  counts: Record<string, number>
  reset(current: Progress, chosen: ReadonlySet<string>, now: number): Progress
  /** Las misiones de lo elegido que siguen hechas después. */
  left(chosen: ReadonlySet<string>): number
}

/** De quién es el progreso de este navegador: el personaje atado a la cuenta y el que se ve. */
const owner = () =>
  `${readState(safeStorage).profile ?? ''} ${readCharacters(safeStorage)?.active ?? ''}`

/**
 * Lo que tiene la cuenta, que otro aparato pudo cambiar: sin ello, lo que este navegador aún no ha
 * traído volvería tras borrar todo. Sin cuenta, nada; `null` si no se pudo leer.
 */
async function inAccount(): Promise<Progress | null> {
  const { profile } = readState(safeStorage)
  if (!profile) return emptyProgress()
  const pulled = await pullEntries((url, init) => fetch(url, init), undefined, profile)
  return pulled.status === 'ok' ? fromEntries(pulled.entries) : null
}

function open(page: ResetPage, { counts, reset, left }: Parts) {
  const dialog = progressDialog('reset')
  const all = dialog?.querySelector<HTMLInputElement>('[data-ck-reset-all]')
  const parts = dialog?.querySelector<HTMLFieldSetElement>('[data-ck-reset-parts]')
  const go = dialog?.querySelector<HTMLButtonElement>('button[value="reset"]')
  const note = dialog?.querySelector<HTMLElement>('[data-ck-reset-note]')
  if (!dialog || !all || !parts || !go || !note || dialog.open || page.refuse()) return
  for (const el of dialog.querySelectorAll<HTMLElement>('[data-ck-reset-count]')) {
    el.textContent = s.count(counts[el.dataset.ckResetCount ?? ''] ?? 0)
  }
  const characters = readCharacters(safeStorage)
  const active = activeCharacter(characters)
  const who = dialog.querySelector('[data-ck-reset-who]')
  if (who) {
    who.textContent = active && characters!.list.length > 1 ? s.onlyOf(active.name) : ''
  }
  const mine = owner()
  /** Guarda si el progreso sigue siendo el del personaje con el que se abrió. */
  const save = (change: ProgressChange) => {
    if (owner() === mine) return page.save(change)
    page.toast(s.switched)
    return false
  }

  // Borrar todo se elige cada vez: la casilla nunca sigue marcada de la vez anterior.
  all.checked = false
  const paint = () => {
    parts.disabled = all.checked
    note.textContent = ''
  }
  paint()

  let closed = false
  let busy = false
  /** Borrar todo no cierra el diálogo hasta leer la cuenta: cerrarlo antes lo cancela. */
  const erase = async (event: Event) => {
    if (busy) return event.preventDefault()
    if (!all.checked) return
    event.preventDefault()
    busy = true
    note.textContent = s.erasing
    const account = await inAccount()
    if (closed || !dialog.open) return
    busy = false
    // La casilla pudo desmarcarse mientras se leía.
    if (!all.checked) return paint()
    if (!account) {
      note.textContent = s.unreachable
      return
    }
    dialog.close('all')
    // Lo antiguo que espera a otro personaje no es de este (UX-01): ese aún puede traerlo.
    const held = legacyHeld((key) => safeStorage.getItem(key))
    const keys = held ? [] : storedKeys(localStore())
    const saved = save((current, now) => resetAll(mergeProgress(current, account), keys, now))
    if (saved) page.toast(s.allDone)
  }
  all.addEventListener('change', paint)
  go.addEventListener('click', erase)

  dialog.addEventListener(
    'close',
    () => {
      closed = true
      all.removeEventListener('change', paint)
      go.removeEventListener('click', erase)
      if (dialog.returnValue !== 'reset') return
      const chosen = new Set(
        [...parts.querySelectorAll<HTMLInputElement>('[data-ck-reset]')]
          .filter((box) => box.checked)
          .map((box) => box.dataset.ckReset ?? ''),
      )
      if (!chosen.size || !save((current, now) => reset(current, chosen, now))) return
      const still = left(chosen)
      page.toast(still ? s.doneExcept(still) : s.done)
    },
    { once: true },
  )
  // Sin esto, cerrar con Escape o fuera del diálogo dejaría el «reset» de la vez anterior.
  dialog.returnValue = ''
  dialog.showModal()
}

/** El de una checklist de pasos. `wholeKeys`: las claves de sus Objetos. */
export function openStepsReset(page: ResetPage, m: ChecklistModel, wholeKeys: string[]) {
  const progress = page.progress()
  const whole = new Set(wholeKeys)
  open(page, {
    counts: {
      steps: stepsDone(progress, m),
      prereqs: Object.keys(progress.prereqs).filter((key) => key.startsWith(`${m.id}:`)).length,
      owned: Object.keys(progress.owned).filter((key) => ownedInChecklist(key, m, whole)).length,
    },
    reset: (current, chosen, now) =>
      resetChecklist(
        current,
        m,
        {
          steps: chosen.has('steps'),
          prereqs: chosen.has('prereqs'),
          owned: chosen.has('owned'),
        },
        wholeKeys,
        now,
      ),
    left: (chosen) => (chosen.has('steps') ? questsLeft(page.progress(), m) : 0),
  })
}

/** El de una checklist de almas. */
export function openSoulsReset(page: ResetPage, data: SoulsIslandData) {
  open(page, {
    counts: { souls: soulsDone(page.progress(), data) },
    reset: (current, _, now) => resetSouls(current, data, now),
    left: () => 0,
  })
}

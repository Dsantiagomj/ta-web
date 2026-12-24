import { CloseIcon } from '@/components/game/icons'
import { checklistPageStrings as s } from '@/lib/checklists/strings'

/** La hoja de abajo de los móviles, donde la isla abre cada paso. */
export function StepSheet() {
  return (
    <dialog className="ck-sheet" aria-label={s.stepsLabel} data-ck-sheet>
      <div className="ck-sheet__grab" aria-hidden="true" />
      <button type="button" className="ck-x" data-ck-close aria-label={s.close}>
        <CloseIcon />
      </button>
    </dialog>
  )
}

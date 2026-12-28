import { CloseIcon } from '@/components/game/icons'
import { Checkbox } from '@/components/ui/Checkbox'

import { pageStrings as p } from './page-strings'

/** Lo que se puede reiniciar de una checklist de pasos. */
const STEP_RESETS = [
  ['steps', p.resetSteps],
  ['prereqs', p.resetPrereqs],
  ['owned', p.resetOwned],
] as const

/**
 * La copia de seguridad, el reinicio y el aviso de abajo. Los abre la isla; sin JavaScript no
 * hacen falta, porque no hay progreso que guardar.
 */
export function ProgressDialogs({
  resets = STEP_RESETS,
}: {
  /** Lo que se puede elegir al reiniciar; las de almas solo reinician sus almas. */
  resets?: readonly (readonly [string, string])[]
} = {}) {
  return (
    <>
      <dialog className="dlg ck-dlg" aria-labelledby="ck-backup-t" data-ck-dialog="backup">
        <div className="dlg__in ck-dlg__in">
          <button type="button" className="ck-x" data-dlg-close aria-label={p.close}>
            <CloseIcon />
          </button>
          <h2 className="ck-dlg__t" id="ck-backup-t">
            {p.backup}
          </h2>
          <p>{p.backupIntro}</p>
          <p className="ck-dlg__state" data-ck-backup-state />
          <div className="ck-dlg__act ck-dlg__act--start">
            <button type="button" className="ck-btn" data-ck-download>
              {p.download}
            </button>
            <label className="ck-ghost ck-file">
              {p.restore}
              <input
                type="file"
                accept="application/json,.json"
                className="sr-only"
                data-ck-restore
              />
            </label>
          </div>
        </div>
      </dialog>
      <dialog className="dlg ck-dlg" aria-labelledby="ck-reset-t" data-ck-dialog="reset">
        <form method="dialog" className="dlg__in ck-dlg__in">
          <h2 className="ck-dlg__t" id="ck-reset-t">
            {p.reset}
          </h2>
          <p>{p.resetIntro}</p>
          <fieldset className="ck-dlg__opts" data-ck-reset-parts>
            <legend className="sr-only">{p.resetWhat}</legend>
            {resets.map(([key, label]) => (
              <label key={key}>
                <Checkbox defaultChecked data-ck-reset={key} />
                <span>
                  {label} <span className="ck-muted" data-ck-reset-count={key} />
                </span>
              </label>
            ))}
          </fieldset>
          <div className="ck-dlg__opts ck-dlg__all">
            <label>
              <Checkbox data-ck-reset-all aria-describedby="ck-reset-all-n" />
              <span>{p.resetAll}</span>
            </label>
            <p className="ck-muted" id="ck-reset-all-n">
              {p.resetAllNote} <span data-ck-reset-who />
            </p>
          </div>
          <p>{p.resetWarn}</p>
          <p className="ck-dlg__note" role="status" data-ck-reset-note />
          <div className="ck-dlg__act">
            <button type="submit" className="ck-ghost" value="cancel">
              {p.cancel}
            </button>
            <button type="submit" className="ck-btn ck-btn--danger" value="reset">
              <span className="ck-dlg__some">{p.resetConfirm}</span>
              <span className="ck-dlg__every">{p.resetAllConfirm}</span>
            </button>
          </div>
        </form>
      </dialog>
    </>
  )
}

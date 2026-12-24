import { useEffect, useId, useRef, useState, type FormEvent } from 'react'

import { REPORT_REASONS, type ReportReason } from '@/lib/comments/rules'

import { quoteText, reportStrings as s } from './report-strings'
import type { BoardPost, ThreadMessage } from './types'

/**
 * Reportar un anuncio o un mensaje suyo. Se baja al usarlo y no comparte textos ni lógica con el
 * panel: un módulo de los dos iría en un trozo aparte y el panel pesaría más al abrirlo.
 */
export function ReportDialog({
  post,
  message,
  onSend,
  onClose,
}: {
  post: BoardPost
  message?: ThreadMessage
  /** Lo envía; devuelve por qué no se pudo, o nada si salió. */
  onSend: (reason: ReportReason) => Promise<string | void>
  onClose: () => void
}) {
  const [reason, setReason] = useState<ReportReason | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const dialog = useRef<HTMLDialogElement>(null)
  const title = useId()

  // Sincroniza con el <dialog>, fuera de React: se abre al pintarse.
  useEffect(() => dialog.current?.showModal(), [])

  const send = async (event: FormEvent) => {
    event.preventDefault()
    if (!reason || busy) return
    setBusy(true)
    setError('')
    const failed = await onSend(reason)
    setBusy(false)
    if (failed) return setError(failed)
    dialog.current?.close()
  }

  return (
    <dialog
      ref={dialog}
      className="tb-dlg"
      aria-labelledby={title}
      onClose={onClose}
      // Escape cierra este diálogo, no el panel de debajo.
      onKeyDown={(event) => event.key === 'Escape' && event.stopPropagation()}
      onClick={(event) => {
        event.stopPropagation()
        if (event.target === event.currentTarget) dialog.current?.close()
      }}
    >
      <form onSubmit={send}>
        <h3 id={title}>{message ? s.message : s.post}</h3>
        <p className="tb-dlg__q">{quoteText((message ?? post).author, (message ?? post).body)}</p>
        <fieldset>
          <legend className="sr-only">{s.reason}</legend>
          {REPORT_REASONS.map((one) => (
            <label key={one}>
              <input
                type="radio"
                name="reason"
                checked={reason === one}
                onChange={() => setReason(one)}
              />
              {s.reasons[one]}
            </label>
          ))}
        </fieldset>
        <p className="tb-quiet">{message ? s.hint.message : s.hint.post}</p>
        {error && (
          <p className="tb-err" role="alert">
            {error}
          </p>
        )}
        <div className="tb-acts tb-acts--end">
          <button
            type="button"
            className="tb-btn"
            data-tone="ghost"
            onClick={() => dialog.current?.close()}
          >
            {s.cancel}
          </button>
          <button
            type="submit"
            className="tb-btn"
            data-tone="primary"
            disabled={!reason}
            aria-disabled={busy}
          >
            {busy ? s.sending : s.send}
          </button>
        </div>
      </form>
    </dialog>
  )
}

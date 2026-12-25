import { useId, useState, type FormEvent } from 'react'

import { Dialog } from '@/components/ui/Dialog'

const s = {
  reason: 'Motivo',
  cancel: 'Cancelar',
  send: 'Reportar',
  sending: 'Enviando…',
} as const

/**
 * El diálogo de reportar del tablero y de los intercambios: qué se reporta, los motivos y qué pasa
 * después. Cada parte pone lo suyo (ReportDialog.tsx).
 */
export function ReportBox<Reason extends string>({
  title,
  quote,
  reasons,
  hint,
  onSend,
  onClose,
}: {
  title: string
  /** Lo que se reporta, si es un texto. */
  quote?: string
  reasons: readonly (readonly [id: Reason, label: string])[]
  hint: string
  /** Lo envía; devuelve por qué no se pudo, o nada si salió. */
  onSend: (reason: Reason) => Promise<string | void>
  onClose: () => void
}) {
  const [reason, setReason] = useState<Reason | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  // Al cerrarse sigue pintado, para verlo salir.
  const [open, setOpen] = useState(true)
  const titleId = useId()

  const send = async (event: FormEvent) => {
    event.preventDefault()
    if (!reason || busy) return
    setBusy(true)
    setError('')
    const failed = await onSend(reason)
    setBusy(false)
    if (failed) return setError(failed)
    setOpen(false)
  }

  return (
    // Escape cierra este diálogo, no el panel de debajo.
    <Dialog
      open={open}
      nested
      busy={busy}
      className="tb-dlg"
      titleId={titleId}
      onClose={() => {
        setOpen(false)
        onClose()
      }}
    >
      <form method="post" className="dlg__in" onSubmit={send}>
        <h3 id={titleId}>{title}</h3>
        {quote && <p className="tb-dlg__q">{quote}</p>}
        <fieldset>
          <legend className="sr-only">{s.reason}</legend>
          {reasons.map(([id, label]) => (
            <label key={id}>
              <input
                type="radio"
                name="reason"
                checked={reason === id}
                onChange={() => setReason(id)}
              />
              {label}
            </label>
          ))}
        </fieldset>
        <p className="tb-quiet">{hint}</p>
        {error && (
          <p className="tb-err" role="alert">
            {error}
          </p>
        )}
        <div className="tb-acts tb-acts--end">
          <button type="button" className="tb-btn" data-tone="ghost" onClick={() => setOpen(false)}>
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
    </Dialog>
  )
}

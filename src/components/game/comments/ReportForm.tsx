import { useState } from 'react'

import { REPORT_REASONS, type ReportReason } from '@/lib/comments/rules'

import { call } from './call'
import { errorMessage, reportQuote } from './logic'
import { commentStrings as s } from './strings'
import type { PublicComment } from './types'

/** El diálogo de reportar: un `<dialog>` nativo, con el motivo en radios. */
export function ReportForm({
  comment,
  titleId,
  sending,
  setSending,
  close,
  onSent,
}: {
  comment: PublicComment
  titleId: string
  /** Mientras se envía, el diálogo no se cierra con Escape ni con un clic fuera. */
  sending: boolean
  setSending: (sending: boolean) => void
  close: () => void
  onSent: (id: string) => void
}) {
  const [reason, setReason] = useState<ReportReason | ''>('')
  const [error, setError] = useState('')

  const send = async (event: React.FormEvent) => {
    event.preventDefault()
    if (!reason) return
    setSending(true)
    setError('')
    const r = await call(`/api/comentarios/${comment.id}/reporte`, {
      method: 'POST',
      body: { reason },
    })
    setSending(false)
    if (r.status === 204) {
      onSent(comment.id)
      close()
    } else setError(errorMessage('report', r.status, r.data?.error).text)
  }

  return (
    <form method="post" className="dlg__in" onSubmit={send} aria-labelledby={titleId}>
      <h3 id={titleId} className="cmt-report__title">
        {s.report.title}
      </h3>
      <p className="cmt-report__who">{reportQuote(comment)}</p>
      <fieldset className="cmt-report__why">
        <legend className="cmt-sr">{s.report.reason}</legend>
        {REPORT_REASONS.map((value) => (
          <label key={value}>
            <input
              type="radio"
              name="reason"
              value={value}
              checked={reason === value}
              onChange={() => setReason(value)}
            />
            {s.report.reasons[value]}
          </label>
        ))}
      </fieldset>
      <p className="cmt-report__hint">{s.report.hint}</p>
      {error && (
        <p role="alert" className="cmt__error">
          {error}
        </p>
      )}
      <div className="cmt__acts">
        <button type="button" className="cmt-btn" data-tone="ghost" onClick={close}>
          {s.report.cancel}
        </button>
        <button type="submit" className="cmt-btn" data-tone="primary" disabled={!reason || sending}>
          {sending ? s.report.sending : s.report.send}
        </button>
      </div>
    </form>
  )
}

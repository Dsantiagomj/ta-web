import { useId, useRef, useState, type FormEvent } from 'react'

import { Face } from '@/components/board/Face'
import { useDraft } from '@/components/board/use-draft'
import { call } from '@/components/game/comments/call'
import { MESSAGE_MAX_CHARS } from '@/lib/board/limits'

import { errorText } from './logic'
import { tradeDetailStrings as s } from './trade-strings'
import type { TradeDetail, WriteAnswer } from './types'

/** Escribir en la conversación de un cambio, con el personaje que lo hace. */
export function TradeSay({
  trade,
  onSent,
  onRefused,
}: {
  trade: TradeDetail
  onSent: (answer: WriteAnswer | null) => void
  /** El servidor dice que las cosas ya no están así: hay que releer. */
  onRefused: () => void
}) {
  const id = useId()
  const [draft, change, clear] = useDraft(`say-trade:${trade.id}`, { body: '' })
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const field = useRef<HTMLTextAreaElement>(null)

  const send = async (event: FormEvent) => {
    event.preventDefault()
    if (busy || !draft.body.trim()) return
    setBusy(true)
    setError('')
    const { status, data } = await call<WriteAnswer>(`/api/intercambios/${trade.id}/mensajes`, {
      method: 'POST',
      body: { body: draft.body },
    })
    setBusy(false)
    if (status === 201) {
      clear()
      field.current?.focus({ preventScroll: true })
      return onSent(data)
    }
    setError(errorText(status, data?.error, s.say.failed))
    if (status === 404 || status === 409) onRefused()
  }

  return (
    <form method="post" className="tb-say it-say" onSubmit={send} noValidate>
      <label className="sr-only" htmlFor={id}>
        {s.say.label}
      </label>
      <textarea
        id={id}
        ref={field}
        className="tb-input"
        rows={2}
        maxLength={MESSAGE_MAX_CHARS}
        placeholder={trade.state === 'accepted' ? s.say.meet : s.say.placeholder}
        value={draft.body}
        onChange={(event) => change({ body: event.target.value })}
      />
      {error && (
        <p className="tb-err" role="alert">
          {error}
        </p>
      )}
      <div className="tb-say__r">
        <Face person={trade.me} size="sm" />
        <span>
          {s.say.as} <b>{trade.me.name}</b>
        </span>
        <button
          type="submit"
          className="tb-btn"
          data-tone="primary"
          disabled={!draft.body.trim()}
          aria-disabled={busy}
        >
          {busy ? s.say.sending : s.say.send}
        </button>
      </div>
    </form>
  )
}

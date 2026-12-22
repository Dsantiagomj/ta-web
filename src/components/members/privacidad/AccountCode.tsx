'use client'

import { useState } from 'react'

import { privacidadStrings } from './strings'

const s = privacidadStrings.code

export type CodeAction = 'export' | 'delete'

type SendState = 'idle' | 'sending' | 'sent' | 'rate_limited' | 'signed_out' | 'failed'

const CODE = /^\d{6}$/

/** Lo que escribe el miembro, solo con las cifras y sin pasar de seis. */
export const onlyDigits = (value: string) => value.replace(/\D/g, '').slice(0, 6)

/**
 * El código de un solo uso de exportar o borrar (SA-03): pide uno a /api/cuenta/codigo, guarda
 * el `challenge` que devuelve (solo lo tiene esta página) y lleva lo que se escribe.
 * `body()` es lo que la acción manda con su petición.
 */
export function useAccountCode(action: CodeAction) {
  const [challenge, setChallenge] = useState<string | null>(null)
  const [state, setState] = useState<SendState>('idle')
  const [code, setCode] = useState('')

  async function send() {
    if (state === 'sending') return
    setState('sending')
    let response: Response
    try {
      response = await fetch('/api/cuenta/codigo', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ action }),
      })
    } catch {
      return setState('failed')
    }
    if (response.status === 429) return setState('rate_limited')
    if (response.status === 401) return setState('signed_out')
    const body = (await response.json().catch(() => null)) as { challenge?: unknown } | null
    if (!response.ok || typeof body?.challenge !== 'string') return setState('failed')
    setChallenge(body.challenge)
    setCode('')
    setState('sent')
  }

  function reset() {
    setChallenge(null)
    setCode('')
    setState('idle')
  }

  return {
    state,
    code,
    setCode: (value: string) => setCode(onlyDigits(value)),
    clearCode: () => setCode(''),
    send,
    reset,
    sent: challenge !== null,
    ready: challenge !== null && CODE.test(code),
    body: () => ({ code, challenge }),
  }
}

export type AccountCode = ReturnType<typeof useAccountCode>

const SEND_ERRORS: Partial<Record<SendState, string>> = {
  rate_limited: s.rateLimited,
  signed_out: s.signedOut,
  failed: s.failed,
}

/**
 * El bloque del código: antes de pedirlo, a qué correo irá y el botón para mandarlo; después,
 * el campo de seis cifras y «Enviar otro código». Los errores de la acción van fuera de aquí.
 */
export function CodeField({
  id,
  email,
  code,
  disabled,
  invalid,
  describedBy,
}: {
  id: string
  email: string
  code: AccountCode
  disabled?: boolean
  invalid?: boolean
  describedBy?: string
}) {
  const sending = code.state === 'sending'
  const sendError = SEND_ERRORS[code.state]

  return (
    <div className="mb-field">
      {code.sent ? (
        <>
          <label className="mb-label" htmlFor={`${id}-code`}>
            {s.label}
          </label>
          <input
            className="mb-input"
            id={`${id}-code`}
            type="text"
            inputMode="numeric"
            autoComplete="one-time-code"
            maxLength={6}
            spellCheck={false}
            value={code.code}
            onChange={(event) => code.setCode(event.target.value)}
            disabled={disabled}
            aria-invalid={invalid ? true : undefined}
            aria-describedby={[`${id}-code-hint`, describedBy].filter(Boolean).join(' ')}
          />
          <p className="mb-field__hint" id={`${id}-code-hint`} role="status">
            {s.sentTo(email)}
          </p>
          <div className="mb-actions">
            <button
              type="button"
              className="mb-btn mb-btn--ghost"
              onClick={code.send}
              disabled={disabled || sending}
              aria-busy={sending}
            >
              {sending ? s.sending : s.resend}
            </button>
          </div>
        </>
      ) : (
        <>
          <p className="mb-field__hint">{s.ask(email)}</p>
          <div className="mb-actions">
            <button
              type="button"
              className="mb-btn mb-btn--secondary"
              onClick={code.send}
              disabled={disabled || sending}
              aria-busy={sending}
            >
              {sending ? s.sending : s.send}
            </button>
          </div>
        </>
      )}
      {sendError && (
        <p className="mb-field__error" role="alert">
          {sendError}
        </p>
      )}
    </div>
  )
}

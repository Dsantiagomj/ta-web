'use client'

import { useId, useState, type FormEvent } from 'react'

import { entrarHref } from '@/lib/members/client/next-path'
import { forgetAccountTraces } from '@/lib/progress-sync/account-traces'

import { CodeField, useAccountCode } from './AccountCode'
import { Dialog } from './Dialog'
import { privacidadStrings, type RemoveErrorCode } from './strings'

const s = privacidadStrings.remove

const KNOWN: ReadonlySet<string> = new Set(Object.keys(s.errors))

/** El código de error de /api/cuenta/borrar, o el que le toca a un estado sin cuerpo. */
export function errorCodeFor(status: number, body: unknown): RemoveErrorCode {
  const code = (body as { error?: unknown } | null)?.error
  if (typeof code === 'string' && KNOWN.has(code)) return code as RemoveErrorCode
  if (status === 429) return 'rate_limited'
  if (status === 401) return 'signed_out'
  return 'generic'
}

/**
 * «Eliminar la cuenta». El diálogo pide el correo escrito y el código que llega a ese correo
 * (SA-03), con contraseña o sin ella. Al borrarse, se limpia el progreso de este navegador sin
 * enviarlo (la cuenta ya no existe) y se vuelve al inicio. `board`: el tablero está encendido.
 */
export function DeleteAccount({ email, board = false }: { email: string; board?: boolean }) {
  const id = useId()
  const code = useAccountCode('delete')
  const [open, setOpen] = useState(false)
  const [typed, setTyped] = useState('')
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<RemoveErrorCode | null>(null)

  const emailMatches = typed.trim().toLowerCase() === email.trim().toLowerCase()
  const ready = emailMatches && code.ready

  function close() {
    if (pending) return
    setOpen(false)
    setTyped('')
    code.reset()
    setError(null)
  }

  async function submit(event: FormEvent) {
    event.preventDefault()
    if (!ready || pending) return
    setPending(true)
    setError(null)
    let response: Response
    try {
      response = await fetch('/api/cuenta/borrar', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ email: typed, ...code.body() }),
      })
    } catch {
      setPending(false)
      return setError('generic')
    }
    if (response.ok) {
      // Sin enviar nada antes: la cuenta ya no existe y su progreso no debe quedar a la vista.
      await import('@/lib/progress-sync/signout').then(
        (m) => m.clearLocalProgress(),
        () => forgetAccountTraces(),
      )
      window.location.replace('/')
      return
    }
    const failure = errorCodeFor(response.status, await response.json().catch(() => null))
    // Un código equivocado se borra para escribirlo otra vez; con otro error sigue valiendo.
    if (failure === 'code_invalid') code.clearCode()
    setPending(false)
    setError(failure)
  }

  return (
    <section className="mb-card mb-acc-card mb-acc-card--danger" aria-labelledby="priv-borrar">
      <h2 className="mb-h2" id="priv-borrar">
        {s.title}
      </h2>
      <p className="mb-copy">{board ? s.introBoard : s.intro}</p>
      <div className="mb-actions">
        <button
          type="button"
          className="mb-btn mb-btn--secondary mb-btn--danger"
          onClick={() => setOpen(true)}
        >
          {s.open}
        </button>
      </div>

      <Dialog open={open} onClose={close} titleId={`${id}-t`} busy={pending}>
        <form className="mb-dialog__in mb-form" onSubmit={submit} noValidate>
          <h2 className="mb-dialog__title" id={`${id}-t`}>
            {s.dialogTitle}
          </h2>
          <div className="mb-copy">
            <p>{s.lead}</p>
            <ul className="mb-list">
              {(board ? [...s.items.slice(0, 2), s.itemBoard, ...s.items.slice(2)] : s.items).map(
                (item) => (
                  <li key={item}>{item}</li>
                ),
              )}
            </ul>
            <p>{s.undone}</p>
          </div>
          <div className="mb-field">
            <label className="mb-label" htmlFor={`${id}-email`}>
              {s.emailLabel(email)}
            </label>
            <input
              className="mb-input"
              id={`${id}-email`}
              type="email"
              autoComplete="off"
              autoCapitalize="off"
              spellCheck={false}
              placeholder={s.emailPlaceholder}
              value={typed}
              onChange={(event) => setTyped(event.target.value)}
              disabled={pending}
            />
          </div>
          <CodeField
            id={id}
            email={email}
            code={code}
            disabled={pending}
            invalid={error === 'code_invalid'}
            describedBy={error ? `${id}-err` : undefined}
          />
          {error && (
            <p className="mb-field__error" id={`${id}-err`} role="alert">
              {s.errors[error]}{' '}
              {error === 'signed_out' && (
                <a className="mb-link" href={entrarHref('/cuenta/privacidad')}>
                  {s.signInAgain}
                </a>
              )}
            </p>
          )}
          <div className="mb-dialog__act">
            <button
              type="button"
              className="mb-btn mb-btn--ghost"
              onClick={close}
              disabled={pending}
            >
              {s.cancel}
            </button>
            <button
              type="submit"
              className="mb-btn mb-btn--secondary mb-btn--danger"
              disabled={!ready || pending}
              aria-busy={pending}
            >
              {pending ? s.pending : s.confirm}
            </button>
          </div>
        </form>
      </Dialog>
    </section>
  )
}

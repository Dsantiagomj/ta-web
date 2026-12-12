'use client'

import { useId, useState, type FormEvent } from 'react'

import { entrarHref } from '@/lib/members/client/next-path'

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

const needsSignIn = (code: RemoveErrorCode) => code === 'reauth_required' || code === 'signed_out'

/**
 * «Eliminar la cuenta». El diálogo pide el correo escrito y, si la cuenta tiene contraseña, la
 * contraseña; sin ella (solo Google o Discord) el servidor pide una sesión de hace menos de diez
 * minutos y aquí se ofrece volver a entrar. Al borrarse, se limpia el progreso de este
 * navegador sin enviarlo (la cuenta ya no existe) y se vuelve al inicio.
 */
export function DeleteAccount({ email, hasPassword }: { email: string; hasPassword: boolean }) {
  const id = useId()
  const [open, setOpen] = useState(false)
  const [typed, setTyped] = useState('')
  const [password, setPassword] = useState('')
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<RemoveErrorCode | null>(null)

  const emailMatches = typed.trim().toLowerCase() === email.trim().toLowerCase()
  const ready = emailMatches && (!hasPassword || password.length > 0)

  function close() {
    if (pending) return
    setOpen(false)
    setTyped('')
    setPassword('')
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
        body: JSON.stringify({ email: typed, ...(hasPassword ? { password } : {}) }),
      })
    } catch {
      setPending(false)
      return setError('generic')
    }
    if (response.ok) {
      // Sin enviar nada antes: la cuenta ya no existe y su progreso no debe quedar a la vista.
      await import('@/lib/progress-sync/signout').then(
        (m) => m.clearLocalProgress(),
        () => undefined,
      )
      window.location.replace('/')
      return
    }
    setPassword('')
    setPending(false)
    setError(errorCodeFor(response.status, await response.json().catch(() => null)))
  }

  return (
    <section className="mb-card mb-acc-card mb-acc-card--danger" aria-labelledby="priv-borrar">
      <h2 className="mb-h2" id="priv-borrar">
        {s.title}
      </h2>
      <p className="mb-copy">{s.intro}</p>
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
              {s.items.map((item) => (
                <li key={item}>{item}</li>
              ))}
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
          {hasPassword ? (
            <div className="mb-field">
              <label className="mb-label" htmlFor={`${id}-pass`}>
                {s.passwordLabel}
              </label>
              <input
                className="mb-input"
                id={`${id}-pass`}
                type="password"
                autoComplete="current-password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                disabled={pending}
                aria-invalid={error === 'wrong_password' ? true : undefined}
                aria-describedby={error ? `${id}-err` : undefined}
              />
            </div>
          ) : (
            <p className="mb-note">{s.freshNote}</p>
          )}
          {error && (
            <p className="mb-field__error" id={`${id}-err`} role="alert">
              {s.errors[error]}{' '}
              {needsSignIn(error) && (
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

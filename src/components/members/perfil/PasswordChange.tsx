'use client'

import { useId, useState, type FormEvent } from 'react'

import { authPost } from '@/lib/members/client/auth-api'

import { LineIcon, LockIcon } from '@/components/members/row-icons'
import { ScriptForm, SubmitButton } from '@/components/ui/ScriptForm'

import { Feedback } from './Feedback'
import { checkPasswords, errorText, type PasswordProblem } from './perfil-rules'
import { perfilStrings as s } from './perfil-strings'

/** La fila «Contraseña» y su cambio (`POST /api/auth/change-password`). Solo con contraseña. */
export function PasswordChange() {
  const id = useId()
  const [open, setOpen] = useState(false)
  const [current, setCurrent] = useState('')
  const [next, setNext] = useState('')
  const [problem, setProblem] = useState<PasswordProblem | null>(null)
  const [serverError, setServerError] = useState<string | null>(null)
  const [saved, setSaved] = useState(false)
  const [pending, setPending] = useState(false)

  async function submit(event: FormEvent) {
    event.preventDefault()
    if (pending) return
    setServerError(null)
    setSaved(false)
    const found = checkPasswords(current, next)
    setProblem(found)
    if (found) return
    setPending(true)
    const result = await authPost('/change-password', {
      currentPassword: current,
      newPassword: next,
      revokeOtherSessions: true,
    })
    setPending(false)
    if (!result.ok) {
      // La contraseña actual equivocada es del campo; lo demás (clave filtrada, límite…) del formulario.
      if (result.code === 'INVALID_PASSWORD') {
        setProblem({ field: 'current', error: errorText(result.code, result.status) })
      } else if (result.code === 'PASSWORD_TOO_SHORT' || result.code === 'PASSWORD_COMPROMISED') {
        setProblem({ field: 'next', error: errorText(result.code, result.status) })
      } else {
        setServerError(errorText(result.code, result.status))
      }
      return
    }
    setCurrent('')
    setNext('')
    setOpen(false)
    setSaved(true)
  }

  const field = (which: 'current' | 'next') => {
    const error = problem?.field === which ? problem.error : null
    return {
      error,
      errorId: `${id}-${which}-error`,
      props: {
        'aria-invalid': error ? (true as const) : undefined,
        'aria-describedby':
          [error ? `${id}-${which}-error` : null, which === 'next' ? `${id}-next-hint` : null]
            .filter(Boolean)
            .join(' ') || undefined,
      },
    }
  }
  const cur = field('current')
  const nxt = field('next')

  return (
    <div className="mb-line-block">
      <div className="mb-line">
        <LineIcon>
          <LockIcon />
        </LineIcon>
        <div className="mb-line__main">
          <b>{s.passwordLabel}</b>
          <span>{s.passwordNote}</span>
        </div>
        <div className="mb-line__side">
          <button
            type="button"
            className="mb-btn mb-btn--secondary"
            aria-expanded={open}
            aria-controls={`${id}-form`}
            onClick={() => setOpen((v) => !v)}
          >
            {s.passwordChange}
          </button>
        </div>
      </div>
      <Feedback kind={serverError ? 'error' : saved ? 'ok' : null}>
        {serverError ?? s.passwordSaved}
      </Feedback>
      {open && (
        <ScriptForm id={`${id}-form`} className="mb-form mb-reveal" onSubmit={submit} noValidate>
          <div className="mb-field">
            <label className="mb-label" htmlFor={`${id}-current`}>
              {s.passwordCurrent}
            </label>
            <input
              id={`${id}-current`}
              className="mb-input"
              type="password"
              value={current}
              autoComplete="current-password"
              onChange={(e) => setCurrent(e.target.value)}
              {...cur.props}
            />
            {cur.error && (
              <p className="mb-field__error" id={cur.errorId}>
                {cur.error}
              </p>
            )}
          </div>
          <div className="mb-field">
            <label className="mb-label" htmlFor={`${id}-next`}>
              {s.passwordNew}
            </label>
            <input
              id={`${id}-next`}
              className="mb-input"
              type="password"
              value={next}
              autoComplete="new-password"
              onChange={(e) => setNext(e.target.value)}
              {...nxt.props}
            />
            <p className="mb-field__hint" id={`${id}-next-hint`}>
              {s.passwordHint}
            </p>
            {nxt.error && (
              <p className="mb-field__error" id={nxt.errorId}>
                {nxt.error}
              </p>
            )}
          </div>
          <div className="mb-actions">
            <SubmitButton className="mb-btn mb-btn--primary" aria-disabled={pending}>
              {pending ? s.passwordSaving : s.passwordSave}
            </SubmitButton>
          </div>
        </ScriptForm>
      )}
    </div>
  )
}

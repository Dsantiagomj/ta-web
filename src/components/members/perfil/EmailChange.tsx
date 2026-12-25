'use client'

import { useId, useState, type FormEvent } from 'react'

import { authPost } from '@/lib/members/client/auth-api'

import { LineIcon, MailIcon } from '@/components/members/row-icons'
import { ScriptForm, SubmitButton } from '@/components/ui/ScriptForm'

import { Feedback } from './Feedback'
import { checkNewEmail, errorText } from './perfil-rules'
import { perfilStrings as s } from './perfil-strings'

/** La fila «Correo» y su cambio (`POST /api/auth/change-email`: el primer enlace va al correo de ahora y el del correo nuevo, al abrirlo). */
export function EmailChange({ email }: { email: string }) {
  const id = useId()
  const [open, setOpen] = useState(false)
  const [value, setValue] = useState('')
  const [fieldError, setFieldError] = useState<string | null>(null)
  const [serverError, setServerError] = useState<string | null>(null)
  const [sentTo, setSentTo] = useState<string | null>(null)
  const [pending, setPending] = useState(false)

  async function submit(event: FormEvent) {
    event.preventDefault()
    if (pending) return
    setServerError(null)
    const checked = checkNewEmail(value, email)
    if (!checked.ok) {
      setFieldError(checked.error)
      return
    }
    setFieldError(null)
    setPending(true)
    const result = await authPost('/change-email', {
      newEmail: checked.value,
      callbackURL: '/cuenta/perfil',
    })
    setPending(false)
    if (!result.ok) {
      setServerError(errorText(result.code, result.status))
      return
    }
    setSentTo(checked.value)
    setValue('')
    setOpen(false)
  }

  const errorId = `${id}-error`
  const hintId = `${id}-hint`
  return (
    <div className="mb-line-block">
      <div className="mb-line">
        <LineIcon>
          <MailIcon />
        </LineIcon>
        <div className="mb-line__main">
          <b>{s.emailLabel}</b>
          <span>{email}</span>
        </div>
        <div className="mb-line__side">
          <span className="mb-tag mb-tag--ok">{s.emailVerified}</span>
          <button
            type="button"
            className="mb-btn mb-btn--secondary"
            aria-expanded={open}
            aria-controls={`${id}-form`}
            onClick={() => setOpen((v) => !v)}
          >
            {s.emailChange}
          </button>
        </div>
      </div>
      <Feedback kind={serverError ? 'error' : sentTo ? 'ok' : null}>
        {serverError ?? (sentTo ? s.emailPending(email, sentTo) : null)}
      </Feedback>
      {open && (
        <ScriptForm id={`${id}-form`} className="mb-form mb-reveal" onSubmit={submit} noValidate>
          <div className="mb-field">
            <label className="mb-label" htmlFor={id}>
              {s.emailNewLabel}
            </label>
            <input
              id={id}
              className="mb-input"
              type="email"
              value={value}
              autoComplete="email"
              aria-invalid={fieldError ? true : undefined}
              aria-describedby={fieldError ? `${errorId} ${hintId}` : hintId}
              onChange={(e) => setValue(e.target.value)}
            />
            <p className="mb-field__hint" id={hintId}>
              {s.emailHint}
            </p>
            {fieldError && (
              <p className="mb-field__error" id={errorId}>
                {fieldError}
              </p>
            )}
          </div>
          <div className="mb-actions">
            <SubmitButton className="mb-btn mb-btn--primary" aria-disabled={pending}>
              {pending ? s.emailSending : s.emailSend}
            </SubmitButton>
          </div>
        </ScriptForm>
      )}
    </div>
  )
}

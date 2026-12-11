'use client'

import { useRouter } from 'next/navigation'
import { useId, useState, type FormEvent } from 'react'

import { authPost } from '@/lib/members/client/auth-api'

import { Feedback } from './Feedback'
import { NAME_MAX, checkName, errorText } from './perfil-rules'
import { perfilStrings as s } from './perfil-strings'

/** «Tú»: el avatar y el nombre visible (`POST /api/auth/update-user`). */
export function NameForm({ name, avatar }: { name: string; avatar: string | null }) {
  const router = useRouter()
  const id = useId()
  const [value, setValue] = useState(name)
  const [fieldError, setFieldError] = useState<string | null>(null)
  const [serverError, setServerError] = useState<string | null>(null)
  const [saved, setSaved] = useState(false)
  const [pending, setPending] = useState(false)

  async function submit(event: FormEvent) {
    event.preventDefault()
    if (pending) return
    setSaved(false)
    setServerError(null)
    const checked = checkName(value)
    if (!checked.ok) {
      setFieldError(checked.error)
      return
    }
    setFieldError(null)
    setPending(true)
    const result = await authPost('/update-user', { name: checked.value })
    setPending(false)
    if (!result.ok) {
      setServerError(errorText(result.code, result.status))
      return
    }
    setValue(checked.value)
    setSaved(true)
    router.refresh()
  }

  const errorId = `${id}-error`
  const hintId = `${id}-hint`
  return (
    <section className="mb-sec" aria-labelledby={`${id}-h`}>
      <h2 className="mb-h2" id={`${id}-h`}>
        {s.nameHeading}
      </h2>
      <div className="mb-who">
        <span className="mb-avatar" aria-hidden="true">
          {avatar ? (
            // Una imagen del proveedor (Google o Discord): ni next/image ni tamaños, es un avatar.
            // eslint-disable-next-line @next/next/no-img-element
            <img src={avatar} alt="" referrerPolicy="no-referrer" />
          ) : (
            [...name][0]?.toUpperCase()
          )}
        </span>
        <form className="mb-form mb-who__form" onSubmit={submit} noValidate>
          <div className="mb-field">
            <label className="mb-label" htmlFor={id}>
              {s.nameLabel}
            </label>
            <input
              id={id}
              className="mb-input"
              type="text"
              value={value}
              maxLength={NAME_MAX}
              autoComplete="nickname"
              aria-invalid={fieldError ? true : undefined}
              aria-describedby={fieldError ? `${errorId} ${hintId}` : hintId}
              onChange={(e) => {
                setValue(e.target.value)
                setSaved(false)
              }}
            />
            <p className="mb-field__hint" id={hintId}>
              {s.nameHint}
            </p>
            {fieldError && (
              <p className="mb-field__error" id={errorId}>
                {fieldError}
              </p>
            )}
          </div>
          <div className="mb-actions">
            <button className="mb-btn mb-btn--secondary" type="submit" aria-disabled={pending}>
              {pending ? s.nameSaving : s.nameSave}
            </button>
          </div>
          <Feedback kind={serverError ? 'error' : saved ? 'ok' : null}>
            {serverError ?? s.nameSaved}
          </Feedback>
        </form>
      </div>
    </section>
  )
}

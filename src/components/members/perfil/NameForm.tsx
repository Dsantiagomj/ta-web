'use client'

import { useRouter } from 'next/navigation'
import { useId, useState, type FormEvent } from 'react'

import { Card } from '@/components/ui/Card'
import { AvatarButton } from '@/components/members/identity/AvatarButton'
import { AvatarReset } from '@/components/members/identity/AvatarReset'
import { identityStrings as idS } from '@/components/members/identity/identity-strings'
import { authPost } from '@/lib/members/client/auth-api'
import { isCharacterHead } from '@/lib/site/character-head'
import { ScriptForm, SubmitButton, textOf, useTypedBefore } from '@/components/ui/ScriptForm'

import { Feedback } from './Feedback'
import { NAME_MAX, checkName, errorText } from './perfil-rules'
import { perfilStrings as s } from './perfil-strings'

export type NameFormProps = {
  name: string
  avatar: string | null
  /** Si la imagen es una que subió el miembro (y se puede quitar). */
  avatarUploaded: boolean
  hasCharacter: boolean
}

/** «Tú»: la imagen de la cuenta (S6) y el nombre visible (`POST /api/auth/update-user`). */
export function NameForm({ name, avatar, avatarUploaded, hasCharacter }: NameFormProps) {
  const router = useRouter()
  const id = useId()
  const [value, setValue] = useState(name)
  const field = useTypedBefore(value, textOf, setValue)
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
    <Card as="section" className="mb-card mb-acc-card" aria-labelledby={`${id}-h`}>
      <h2 className="mb-h2" id={`${id}-h`}>
        {s.nameHeading}
      </h2>
      <div className="mb-me">
        <AvatarButton avatar={avatar} name={name} />
        <div className="mb-me__text">
          <strong>{idS.imageHeading}</strong>
          <span>
            {avatarUploaded
              ? idS.noteUploaded
              : isCharacterHead(avatar)
                ? idS.noteHead
                : idS.noteOther}
          </span>
          {avatarUploaded && <AvatarReset hasCharacter={hasCharacter} />}
        </div>
      </div>
      <div className="mb-who">
        <ScriptForm className="mb-form mb-who__form" onSubmit={submit} noValidate>
          <div className="mb-field">
            <label className="mb-label" htmlFor={id}>
              {s.nameLabel}
            </label>
            <input
              ref={field}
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
            <SubmitButton className="mb-btn mb-btn--secondary" aria-disabled={pending}>
              {pending ? s.nameSaving : s.nameSave}
            </SubmitButton>
          </div>
          <Feedback kind={serverError ? 'error' : saved ? 'ok' : null}>
            {serverError ?? s.nameSaved}
          </Feedback>
        </ScriptForm>
      </div>
    </Card>
  )
}

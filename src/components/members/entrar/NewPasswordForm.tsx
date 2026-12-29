'use client'

import Link from 'next/link'
import { useRef, useState, type FormEvent } from 'react'

import { ScriptForm, SubmitButton } from '@/components/ui/ScriptForm'

import { postAuth } from './entrar-api'
import { entrarStrings as s } from './entrar-strings'
import { FormAlert, PasswordField, focusFirstInvalid, useSwap } from './fields'
import { ENTRAR } from './links'
import { useRestLine, useScene } from './scene/scene-context'
import { newPasswordError, repeatError } from './validation'

interface NewPasswordFormProps {
  /** El token del enlace del correo; sin él (o con `?error=`), la pantalla nace caducada. */
  token: string | undefined
}

type Step = 'form' | 'done' | 'expired'

const STEP_LINES: Record<Step, string> = {
  form: s.scene.newKey,
  done: s.scene.keyChanged,
  expired: s.scene.keyExpired,
}

/** «Nueva contraseña»: el formulario, «Contraseña cambiada» y «Este enlace ya no sirve». */
export function NewPasswordForm({ token }: NewPasswordFormProps) {
  const swap = useSwap<Step>(token ? 'form' : 'expired')
  const scene = useScene()
  useRestLine(STEP_LINES[swap.state])
  const form = useRef<HTMLFormElement>(null)
  const [password, setPassword] = useState('')
  const [repeat, setRepeat] = useState('')
  const [errors, setErrors] = useState<{ password?: string; repeat?: string }>({})
  const [failure, setFailure] = useState<string>()
  const [pending, setPending] = useState(false)

  async function submit(event: FormEvent) {
    event.preventDefault()
    if (pending || !token) return
    const found = { password: newPasswordError(password), repeat: repeatError(password, repeat) }
    setErrors(found)
    setFailure(undefined)
    if (found.password || found.repeat) {
      scene({ type: 'fail', line: s.scene.missing })
      focusFirstInvalid(form.current)
      return
    }
    setPending(true)
    const result = await postAuth('/reset-password', { newPassword: password, token })
    setPending(false)
    if (result.ok) {
      swap.go('done')
      return
    }
    if (result.code === 'INVALID_TOKEN') {
      swap.go('expired')
      return
    }
    setFailure(result.message)
    scene({ type: 'fail', line: s.scene.failed })
  }

  return (
    <div id={swap.id}>
      {swap.state === 'form' ? (
        <div key="form" className={swap.className}>
          <header className="mb-head">
            <h1 className="mb-title" tabIndex={-1}>
              {s.newPassword.title}
            </h1>
            <p className="mb-lead">{s.newPassword.lead}</p>
          </header>
          <ScriptForm
            ref={form}
            className="mb-form"
            noValidate
            onSubmit={(event) => void submit(event)}
          >
            {failure ? <FormAlert message={failure} /> : null}
            <PasswordField
              id="nueva-password"
              label={s.newPassword.field}
              name="password"
              autoComplete="new-password"
              value={password}
              onValue={setPassword}
              error={errors.password}
              rule
            />
            <PasswordField
              id="nueva-password-repite"
              label={s.repeatPassword}
              name="password2"
              autoComplete="new-password"
              value={repeat}
              onValue={setRepeat}
              error={errors.repeat}
            />
            <SubmitButton
              className="mb-btn mb-btn--primary mb-btn--block"
              disabled={pending}
              aria-busy={pending}
            >
              {pending ? s.newPassword.pending : s.newPassword.submit}
            </SubmitButton>
          </ScriptForm>
        </div>
      ) : null}
      {swap.state === 'done' ? (
        <div key="done" className={swap.className}>
          <header className="mb-head">
            <h1 className="mb-title" tabIndex={-1}>
              {s.newPassword.doneTitle}
            </h1>
            <p className="mb-lead">{s.newPassword.doneLead}</p>
          </header>
          <div className="mb-actions">
            <Link className="mb-btn mb-btn--primary" href={ENTRAR.signIn}>
              {s.newPassword.enter}
            </Link>
          </div>
        </div>
      ) : null}
      {swap.state === 'expired' ? (
        <div key="expired" className={swap.className}>
          <header className="mb-head">
            <h1 className="mb-title" tabIndex={-1}>
              {s.newPassword.expiredTitle}
            </h1>
            <p className="mb-lead">{s.newPassword.expiredLead}</p>
          </header>
          <div className="mb-actions">
            <Link className="mb-btn mb-btn--primary" href={ENTRAR.reset}>
              {s.newPassword.askAgain}
            </Link>
            <Link className="mb-btn mb-btn--ghost" href={ENTRAR.signIn}>
              {s.newPassword.backToSignIn}
            </Link>
          </div>
        </div>
      ) : null}
    </div>
  )
}

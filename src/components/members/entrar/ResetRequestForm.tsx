'use client'

import Link from 'next/link'
import { useRef, useState, type FormEvent } from 'react'

import { authStrings } from '@/lib/members/client/auth-strings'
import { ScriptForm, SubmitButton } from '@/components/ui/ScriptForm'

import { postAuth } from './entrar-api'
import { entrarStrings as s } from './entrar-strings'
import { Field, FormAlert, focusFirstInvalid, useSwap } from './fields'
import { ENTRAR, withNext } from './links'
import { useScene } from './scene/scene-context'
import { useTurnstile } from './turnstile'
import { emailError } from './validation'

interface ResetRequestFormProps {
  siteKey: string | undefined
  next: string
  hasNext: boolean
}

/** «Recuperar contraseña»: pide el enlace y pasa, en el sitio, a «Revisa tu correo». */
export function ResetRequestForm({ siteKey, next, hasNext }: ResetRequestFormProps) {
  const swap = useSwap<'form' | 'sent'>('form')
  const form = useRef<HTMLFormElement>(null)
  const captcha = useTurnstile(siteKey)
  const scene = useScene()
  const [email, setEmail] = useState('')
  const [error, setError] = useState<string>()
  const [failure, setFailure] = useState<string>()
  const [pending, setPending] = useState(false)
  const carried = hasNext ? next : undefined

  async function submit(event: FormEvent) {
    event.preventDefault()
    if (pending) return
    const found = emailError(email)
    setError(found)
    setFailure(undefined)
    if (found) {
      scene({ type: 'fail', line: s.scene.missing })
      focusFirstInvalid(form.current)
      return
    }
    setPending(true)
    const { token, failed } = await captcha.take()
    if (failed) {
      setFailure(authStrings.captchaFailed)
      scene({ type: 'fail', line: s.scene.failed })
      setPending(false)
      return
    }
    const result = await postAuth(
      '/request-password-reset',
      { email: email.trim(), redirectTo: ENTRAR.newPassword },
      token,
    )
    setPending(false)
    if (!result.ok) {
      setFailure(result.message)
      scene({ type: 'fail', line: s.scene.failed })
      return
    }
    swap.go('sent')
    scene({ type: 'go', scene: 'mailbox', line: s.scene.lookMail })
  }

  return (
    <div id={swap.id}>
      {swap.state === 'form' ? (
        <div key="form" className={swap.className}>
          <header className="mb-head">
            <h1 className="mb-title" tabIndex={-1}>
              {s.reset.title}
            </h1>
            <p className="mb-lead">{s.reset.lead}</p>
          </header>
          <ScriptForm
            ref={form}
            className="mb-form"
            noValidate
            onSubmit={(event) => void submit(event)}
          >
            {failure ? <FormAlert message={failure} /> : null}
            <Field
              id="restablecer-email"
              label={s.email}
              name="email"
              type="email"
              autoComplete="email"
              inputMode="email"
              placeholder={s.emailPlaceholder}
              value={email}
              onValue={setEmail}
              error={error}
            />
            {captcha.widget}
            <SubmitButton
              className="mb-btn mb-btn--primary mb-btn--block"
              disabled={pending}
              aria-busy={pending}
            >
              {pending ? s.reset.pending : s.reset.submit}
            </SubmitButton>
          </ScriptForm>
          <p className="mb-alt">
            <Link className="mb-link" href={withNext(ENTRAR.signIn, carried)}>
              {s.reset.back}
            </Link>
          </p>
        </div>
      ) : (
        <div key="sent" className={swap.className}>
          <header className="mb-head">
            <h1 className="mb-title" tabIndex={-1}>
              {s.reset.sentTitle}
            </h1>
            <p className="mb-lead">
              {s.reset.sentBefore}
              <strong className="mb-address">{email.trim()}</strong>
              {s.reset.sentAfter}
            </p>
          </header>
          <p className="mb-alt">
            <Link className="mb-link" href={withNext(ENTRAR.signIn, carried)}>
              {s.reset.back}
            </Link>
          </p>
        </div>
      )}
    </div>
  )
}

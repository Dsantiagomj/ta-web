'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useRef, useState, type FormEvent } from 'react'

import { SignUpConsent } from '@/components/site/SignUpConsent'
import { track } from '@/lib/analytics/track'
import { authStrings } from '@/lib/members/client/auth-strings'

import { postAuth, verifiedCallback, type Provider } from './entrar-api'
import { entrarStrings as s } from './entrar-strings'
import { Field, FormAlert, PasswordField, StatusNote, focusFirstInvalid } from './fields'
import { ENTRAR, withNext } from './links'
import { rememberEmail } from './pending-email'
import { Providers } from './providers'
import { useTurnstile } from './turnstile'
import { emailError, newPasswordError } from './validation'

interface SignUpFormProps {
  next: string
  hasNext: boolean
  providers: readonly Provider[]
  siteKey: string | undefined
  beta: boolean
  privacyHref: string
  termsHref: string | null
  /** El tope diario de registros con correo ya se alcanzó (sign-up-cap.ts): sin formulario. */
  emailClosed?: boolean
}

type Errors = { email?: string; password?: string; terms?: string }

export function SignUpForm({
  next,
  hasNext,
  providers,
  siteKey,
  beta,
  privacyHref,
  termsHref,
  emailClosed = false,
}: SignUpFormProps) {
  const router = useRouter()
  const form = useRef<HTMLFormElement>(null)
  const captcha = useTurnstile(siteKey)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [accepted, setAccepted] = useState(false)
  const [errors, setErrors] = useState<Errors>({})
  const [failure, setFailure] = useState<string>()
  const [pending, setPending] = useState(false)
  const [checking, setChecking] = useState(false)
  const carried = hasNext ? next : undefined

  async function submit(event: FormEvent) {
    event.preventDefault()
    if (pending) return
    const found: Errors = {
      email: emailError(email),
      password: newPasswordError(password),
      terms: accepted ? undefined : s.errors.termsRequired,
    }
    setErrors(found)
    setFailure(undefined)
    if (found.email || found.password || found.terms) {
      focusFirstInvalid(form.current)
      return
    }
    setPending(true)
    track('signup_start', { method: 'email' })
    setChecking(true)
    const { token, failed } = await captcha.take()
    setChecking(false)
    if (failed) {
      setFailure(authStrings.captchaFailed)
      setPending(false)
      return
    }
    const result = await postAuth(
      '/sign-up/email',
      {
        email: email.trim(),
        password,
        name: s.signUp.defaultName,
        acceptTerms: true,
        callbackURL: verifiedCallback(next),
      },
      token,
    )
    if (result.ok) {
      // La cuenta ya existe, aunque falte verificar el correo.
      track('signup_done', { method: 'email' })
      rememberEmail(email.trim())
      router.push(withNext(ENTRAR.checkEmail, carried))
      return
    }
    setFailure(result.message)
    setPending(false)
  }

  return (
    <>
      <header className="mb-head">
        <p className="mb-eyebrow">{s.eyebrow}</p>
        <h1 className="mb-title" tabIndex={-1}>
          {s.signUp.title}
        </h1>
        <p className="mb-lead">{s.signUp.lead}</p>
      </header>
      {beta ? <StatusNote>{s.betaNotice}</StatusNote> : null}
      {emailClosed ? <ClosedNote providers={providers} /> : null}
      <Providers
        providers={providers}
        next={next}
        privacyHref={privacyHref}
        termsHref={termsHref}
        onStart={(provider) => track('signup_start', { method: provider })}
        divider={!emailClosed}
      />
      {emailClosed ? null : (
        <form ref={form} className="mb-form" noValidate onSubmit={(event) => void submit(event)}>
          {failure ? <FormAlert message={failure} /> : null}
          <Field
            id="registro-email"
            label={s.email}
            name="email"
            type="email"
            autoComplete="email"
            inputMode="email"
            placeholder={s.emailPlaceholder}
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            error={errors.email}
          />
          <PasswordField
            id="registro-password"
            label={s.password}
            name="password"
            autoComplete="new-password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            error={errors.password}
            rule
          />
          <div className="mb-field">
            <SignUpConsent
              privacyHref={privacyHref}
              termsHref={termsHref}
              checked={accepted}
              onChange={setAccepted}
              error={errors.terms}
            />
          </div>
          {captcha.widget}
          {checking ? (
            <p className="mb-field__hint" role="status">
              {s.checkingHuman}
            </p>
          ) : null}
          <button
            type="submit"
            className="mb-btn mb-btn--primary mb-btn--block"
            disabled={pending}
            aria-busy={pending}
          >
            {pending ? s.signUp.pending : s.signUp.submit}
          </button>
        </form>
      )}
      <p className="mb-alt">
        {s.signUp.haveAccount}{' '}
        <Link className="mb-link" href={withNext(ENTRAR.signIn, carried)}>
          {s.signUp.enter}
        </Link>
      </p>
    </>
  )
}

const PROVIDER_NAMES: Record<Provider, string> = { google: 'Google', discord: 'Discord' }

/** El aviso del registro cerrado por hoy: recomienda los proveedores que hay, o volver mañana. */
function ClosedNote({ providers }: { providers: readonly Provider[] }) {
  const c = s.signUp.closed
  const names = providers.map((provider) => PROVIDER_NAMES[provider]).join(' o ')
  return (
    <StatusNote>
      <strong>{c.lead}</strong> {names ? c.recommend(names) : c.tomorrow}
    </StatusNote>
  )
}

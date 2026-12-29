'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useEffect, useRef, useState, type FormEvent, type Ref } from 'react'

import { GiftLine } from '@/components/members/premium/GiftLine'
import { SignUpConsent } from '@/components/site/SignUpConsent'
import { track } from '@/lib/analytics/track'
import { authStrings } from '@/lib/members/client/auth-strings'
import { ScriptForm, SubmitButton } from '@/components/ui/ScriptForm'

import { destinationOf } from './destination'
import { postAuth, verifiedCallback, type Provider } from './entrar-api'
import { entrarStrings as s } from './entrar-strings'
import { Field, FormAlert, PasswordField, StatusNote, focusFirstInvalid } from './fields'
import { ENTRAR, withNext } from './links'
import { rememberEmail } from './pending-email'
import { Providers } from './providers'
import { useScene } from './scene/scene-context'
import { useTurnstile } from './turnstile'
import { emailError, meetsLength, newPasswordError } from './validation'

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
  /** El regalo de Navidad sigue abierto (src/lib/members/gift.ts). */
  gift?: boolean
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
  gift = false,
}: SignUpFormProps) {
  const router = useRouter()
  const scene = useScene()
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
  // Una cuenta recién creada no tiene guías guardadas ni nada que ver en Mi cuenta.
  const asked = hasNext ? destinationOf(next) : null
  const destination = asked === 'guardadas' || asked === 'cuenta' ? null : asked
  // El tope también se puede llenar con la pantalla abierta: lo dice el servidor al enviar.
  const [closedNow, setClosedNow] = useState(false)
  const closed = emailClosed || closedNow
  const note = useRef<HTMLParagraphElement>(null)
  // Sincroniza con el foco del navegador: el formulario enviado desaparece y el aviso lo sustituye.
  useEffect(() => {
    if (closedNow) note.current?.focus()
  }, [closedNow])

  const lit = [!!email && !emailError(email), meetsLength(password), accepted].filter(
    Boolean,
  ).length
  // Sincroniza con la escena, que vive en el marco: un cierre de la puerta por cada dato bien puesto.
  useEffect(() => scene({ type: 'light', lit }), [scene, lit])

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
      scene({ type: 'fail', line: s.scene.missing })
      focusFirstInvalid(form.current)
      return
    }
    setPending(true)
    track('signup_start', { method: 'email' })
    setChecking(true)
    const { token, failed } = await captcha.take()
    setChecking(false)
    if (failed) {
      scene({ type: 'fail', line: s.scene.failed })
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
      scene({ type: 'pass' })
      router.push(withNext(ENTRAR.checkEmail, carried))
      return
    }
    if (result.code === 'SIGN_UP_CLOSED') {
      setClosedNow(true)
      return
    }
    const names = providerNames(providers)
    scene({ type: 'fail', line: result.status === 429 ? s.scene.slowDown : s.scene.failed })
    setFailure(result.status === 429 && names ? s.signUp.busy(names) : result.message)
    setPending(false)
  }

  return (
    <>
      <header className="mb-head">
        <h1 className="mb-title" tabIndex={-1}>
          {s.signUp.title}
        </h1>
        <p className="mb-lead">{destination ? s.signUp.leadFor(destination) : s.signUp.lead}</p>
        {gift ? <GiftLine where="signUp" /> : null}
      </header>
      {beta ? <StatusNote>{s.betaNotice}</StatusNote> : null}
      {closed ? <ClosedNote ref={note} providers={providers} /> : null}
      <Providers
        providers={providers}
        next={next}
        privacyHref={privacyHref}
        termsHref={termsHref}
        onStart={(provider) => track('signup_start', { method: provider })}
        divider={!closed}
      />
      {closed ? null : (
        <ScriptForm
          ref={form}
          className="mb-form"
          noValidate
          onSubmit={(event) => void submit(event)}
        >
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
            onValue={setEmail}
            error={errors.email}
          />
          <PasswordField
            id="registro-password"
            label={s.password}
            name="password"
            autoComplete="new-password"
            value={password}
            onValue={setPassword}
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
          <SubmitButton
            className="mb-btn mb-btn--primary mb-btn--block"
            disabled={pending}
            aria-busy={pending}
          >
            {pending ? s.signUp.pending : s.signUp.submit}
          </SubmitButton>
        </ScriptForm>
      )}
      <p className="mb-alt">
        {s.signUp.haveAccount}{' '}
        <Link className="mb-link" href={withNext(ENTRAR.signIn, carried)}>
          {s.signUp.enter}
        </Link>
      </p>
      <ul className="mb-facts">
        {s.signUpFacts.map((fact) => (
          <li key={fact}>{fact}</li>
        ))}
      </ul>
    </>
  )
}

const PROVIDER_NAMES: Record<Provider, string> = { google: 'Google', discord: 'Discord' }

const providerNames = (providers: readonly Provider[]) =>
  providers.map((provider) => PROVIDER_NAMES[provider]).join(' o ')

/** El aviso del registro cerrado por hoy: manda a los proveedores que hay, o a volver mañana. */
function ClosedNote({
  providers,
  ref,
}: {
  providers: readonly Provider[]
  ref: Ref<HTMLParagraphElement>
}) {
  const c = s.signUp.closed
  const names = providerNames(providers)
  return (
    <StatusNote ref={ref}>
      <strong>{names ? c.useProviders(names) : c.lead}</strong>{' '}
      {names ? c.emailTomorrow : c.tomorrow}
    </StatusNote>
  )
}

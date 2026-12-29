'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useRef, useState, type FormEvent } from 'react'

import { PremiumLock } from '@/components/members/premium/PremiumLock'
import { authStrings } from '@/lib/members/client/auth-strings'
import { ScriptForm, SubmitButton } from '@/components/ui/ScriptForm'

import { destinationOf } from './destination'
import { postAuth, type LastMethod, type Provider } from './entrar-api'
import { entrarStrings as s } from './entrar-strings'
import { Field, FormAlert, PasswordField, StatusNote, focusFirstInvalid } from './fields'
import { ENTRAR, withNext } from './links'
import { rememberEmail } from './pending-email'
import { LastUsed, Providers } from './providers'
import { useRestLine, useScene } from './scene/scene-context'
import { currentPasswordError, emailError } from './validation'

export type SignInNotice =
  | 'verified'
  | 'link'
  | 'provider'
  | 'linked'
  | 'noEmail'
  | 'beta'
  | 'device'
  | 'blocked'
  | 'closed'
  | null

interface SignInFormProps {
  /** A dónde se vuelve tras entrar; ya pasó por `safeNextPath`. */
  next: string
  /** Si el visitante trajo un `?next=`: se conserva en los enlaces a las otras pantallas. */
  hasNext: boolean
  providers: readonly Provider[]
  /** Lo que la URL cuenta: acaba de verificar, un enlace roto, un proveedor que falló. */
  notice: SignInNotice
  beta: boolean
  privacyHref: string
  termsHref: string | null
  /** Con qué se entró la última vez en este navegador (cookie ta-last-method), o nada. */
  lastMethod?: LastMethod | null
  /** Los dispositivos de la cuenta gratis (`freeSessionLimit`), para el aviso `closed`. */
  freeDevices?: number
}

type Errors = { email?: string; password?: string }

/** Lo que dice el guardia de cada aviso con el que se llega. */
const NOTICE_LINES: Partial<Record<NonNullable<SignInNotice>, string>> = {
  verified: s.scene.verified,
  closed: s.scene.otherDoor,
  provider: s.scene.noProvider,
  noEmail: s.scene.noProvider,
  linked: s.scene.known,
}

export function SignInForm({
  next,
  hasNext,
  providers,
  notice,
  beta,
  privacyHref,
  termsHref,
  lastMethod = null,
  freeDevices = 2,
}: SignInFormProps) {
  const router = useRouter()
  const scene = useScene()
  useRestLine((notice && NOTICE_LINES[notice]) ?? null)
  const form = useRef<HTMLFormElement>(null)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [errors, setErrors] = useState<Errors>({})
  const [failure, setFailure] = useState<string>()
  const [pending, setPending] = useState(false)
  const carried = hasNext ? next : undefined
  const destination = hasNext ? destinationOf(next) : null

  async function submit(event: FormEvent) {
    event.preventDefault()
    if (pending) return
    const found = { email: emailError(email), password: currentPasswordError(password) }
    setErrors(found)
    setFailure(undefined)
    if (found.email || found.password) {
      scene({ type: 'fail', line: s.scene.missing })
      focusFirstInvalid(form.current)
      return
    }
    setPending(true)
    const result = await postAuth('/sign-in/email', { email: email.trim(), password })
    if (result.ok) {
      // El guardia deja pasar mientras carga la página siguiente: no se espera a que termine.
      scene({ type: 'pass' })
      // Recarga entera: la cabecera y las páginas leen la sesión nueva.
      window.location.assign(next)
      return
    }
    if (result.status === 403 && result.code === 'EMAIL_NOT_VERIFIED') {
      // Better Auth ya mandó un enlace nuevo (`sendOnSignIn`): se sigue en «Revisa tu correo».
      rememberEmail(email.trim())
      router.push(withNext(ENTRAR.checkEmail, carried))
      return
    }
    const wrong = result.code === 'INVALID_EMAIL_OR_PASSWORD'
    scene({ type: 'fail', line: wrong ? s.scene.wrong : s.scene.failed })
    const beta401 = beta && wrong
    setFailure(beta401 ? result.message + authStrings.betaSuffix : result.message)
    setPending(false)
  }

  return (
    <>
      <header className="mb-head">
        <h1 className="mb-title" tabIndex={-1}>
          {s.signIn.title}
        </h1>
        <p className="mb-lead">{destination ? s.signIn.leadFor(destination) : s.signIn.lead}</p>
      </header>
      {notice === 'verified' ? <StatusNote>{s.verifiedNotice}</StatusNote> : null}
      {notice === 'closed' ? (
        <div className="mb-note" role="status">
          <strong>{s.closedNotice.title}</strong>
          <p>{s.closedNotice.body(freeDevices)}</p>
          <PremiumLock>{s.closedNotice.lock}</PremiumLock>
        </div>
      ) : null}
      {notice === 'beta' ? <FormAlert message={authStrings.betaClosed} /> : null}
      {notice === 'device' ? <FormAlert message={authStrings.deviceLimit} /> : null}
      {notice === 'blocked' ? <FormAlert message={authStrings.memberBlocked} /> : null}
      {notice === 'link' ? <FormAlert message={authStrings.invalidToken} /> : null}
      {notice === 'linked' ? <FormAlert message={s.linkedNotice} /> : null}
      {notice === 'noEmail' ? <FormAlert message={s.noEmailNotice} /> : null}
      {notice === 'provider' ? (
        <FormAlert message={s.providerFailed + (beta ? authStrings.betaSuffix : '')} />
      ) : null}
      <Providers
        providers={providers}
        next={next}
        privacyHref={privacyHref}
        termsHref={termsHref}
        lastMethod={lastMethod}
      />
      <ScriptForm
        ref={form}
        className="mb-form"
        noValidate
        onSubmit={(event) => void submit(event)}
      >
        {failure ? <FormAlert message={failure} /> : null}
        <Field
          id="entrar-email"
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
          id="entrar-password"
          label={s.password}
          name="password"
          autoComplete="current-password"
          value={password}
          onValue={setPassword}
          error={errors.password}
        />
        <p className="mb-small">
          <Link className="mb-link" href={withNext(ENTRAR.reset, carried)}>
            {s.signIn.forgot}
          </Link>
        </p>
        <SubmitButton
          className="mb-btn mb-btn--primary mb-btn--block"
          disabled={pending}
          aria-busy={pending}
        >
          {pending ? s.signIn.pending : s.signIn.submit}
          {lastMethod === 'email' && !pending ? <LastUsed /> : null}
        </SubmitButton>
      </ScriptForm>
      <p className="mb-alt">
        {s.signIn.noAccount}{' '}
        <Link className="mb-link" href={withNext(ENTRAR.signUp, carried)}>
          {s.signIn.createOne}
        </Link>
      </p>
    </>
  )
}

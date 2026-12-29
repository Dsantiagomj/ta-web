'use client'

import Link from 'next/link'
import { useEffect, useRef, useState, useSyncExternalStore } from 'react'

import { authStrings } from '@/lib/members/client/auth-strings'

import { postAuth, verifiedCallback } from './entrar-api'
import { entrarStrings as s } from './entrar-strings'
import { FormAlert, StatusNote } from './fields'
import { ENTRAR, withNext } from './links'
import { forgetEmail, recalledEmail } from './pending-email'
import { useScene } from './scene/scene-context'
import { useTurnstile } from './turnstile'

const noSubscription = () => () => {}
const serverEmail = (): string | null => null

/** Segundos entre un envío y el siguiente que deja pedir la pantalla. */
export const RESEND_WAIT_SECONDS = 20

interface CheckEmailProps {
  next: string
  hasNext: boolean
  siteKey: string | undefined
  beta: boolean
}

/**
 * «Revisa tu correo» tras registrarse o entrar sin verificar. La dirección sale de
 * `sessionStorage` (pending-email.ts), no de la URL. Reenviar pide Turnstile y espera 20
 * segundos entre un envío y el siguiente; el servidor limita además por correo y por IP.
 */
export function CheckEmail({ next, hasNext, siteKey, beta }: CheckEmailProps) {
  const captcha = useTurnstile(siteKey)
  const scene = useScene()
  const title = useRef<HTMLHeadingElement>(null)
  // El servidor no conoce la dirección (está en `sessionStorage`): llega al hidratar.
  const email = useSyncExternalStore(noSubscription, recalledEmail, serverEmail)
  const [seconds, setSeconds] = useState(RESEND_WAIT_SECONDS)
  const [pending, setPending] = useState(false)
  const [sent, setSent] = useState(false)
  const [failure, setFailure] = useState<string>()
  const carried = hasNext ? next : undefined

  // Sincroniza con el foco del navegador: llegar aquí desde el formulario es un cambio de
  // pantalla, y el h1 la anuncia (DESIGN.md, Accessibility).
  useEffect(() => title.current?.focus(), [])

  // Un reloj por cuenta atrás, no uno por segundo: sigue el ritmo aunque React agrupe pintados.
  const counting = seconds > 0
  // Sincroniza con el reloj del navegador (`setInterval`) mientras corre la cuenta atrás.
  useEffect(() => {
    if (!counting) return
    const timer = window.setInterval(() => setSeconds((left) => Math.max(0, left - 1)), 1000)
    return () => window.clearInterval(timer)
  }, [counting])

  async function resend() {
    if (!email || pending || seconds > 0) return
    setPending(true)
    setSent(false)
    setFailure(undefined)
    const { token, failed } = await captcha.take()
    if (failed) {
      setFailure(authStrings.captchaFailed)
      setPending(false)
      return
    }
    const result = await postAuth(
      '/send-verification-email',
      { email, callbackURL: verifiedCallback(next) },
      token,
    )
    setPending(false)
    if (!result.ok) {
      setFailure(result.message)
      return
    }
    setSent(true)
    scene({ type: 'bring' })
    setSeconds(RESEND_WAIT_SECONDS)
  }

  const waiting = seconds > 0
  return (
    <>
      <header className="mb-head">
        <p className="mb-eyebrow">{s.checkEmail.eyebrow}</p>
        <h1 ref={title} className="mb-title" tabIndex={-1}>
          {s.checkEmail.title}
        </h1>
        <p className="mb-lead">
          {email ? (
            <>
              {s.checkEmail.sentTo}
              <strong className="mb-address">{email}</strong>
              {s.checkEmail.open}
            </>
          ) : (
            s.checkEmail.noAddress
          )}
        </p>
        <p className="mb-lead">{s.checkEmail.spam}</p>
      </header>
      {beta ? <StatusNote>{s.checkEmail.betaWait}</StatusNote> : null}
      {failure ? <FormAlert message={failure} /> : null}
      {sent ? (
        <p className="mb-note" role="status">
          {s.checkEmail.resent}
        </p>
      ) : null}
      {captcha.widget}
      <div className="mb-actions">
        <button
          type="button"
          className="mb-btn mb-btn--secondary"
          disabled={!email || pending || waiting}
          aria-busy={pending}
          onClick={() => void resend()}
        >
          {pending ? s.checkEmail.resending : s.checkEmail.resend}
          {waiting && !pending ? (
            <span className="mb-countdown" aria-hidden="true">
              {s.checkEmail.resendIn(seconds)}
            </span>
          ) : null}
        </button>
        <Link
          className="mb-btn mb-btn--ghost"
          href={withNext(ENTRAR.signUp, carried)}
          onClick={forgetEmail}
        >
          {s.checkEmail.another}
        </Link>
      </div>
    </>
  )
}

'use client'

import { useState } from 'react'

import { NEW_TAB, NewTabNote } from '@/components/site/NewTab'

import { entrarStrings as s } from './entrar-strings'
import { startSocial, type LastMethod, type Provider } from './entrar-api'
import { FormAlert } from './fields'

// Las marcas: el trazo de la G de Google en el color de la tinta y el logo de Discord.
export function GoogleMark() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" width="20" height="20">
      <g
        fill="none"
        stroke="currentColor"
        strokeWidth="2.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M20 12.2h-7.6" />
        <path d="M19 7.6A8 8 0 1 0 19.6 14" />
      </g>
    </svg>
  )
}

export function DiscordMark() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" width="20" height="20">
      <path
        fill="currentColor"
        d="M19.5 5.4A16.5 16.5 0 0 0 15.4 4l-.5 1a15 15 0 0 0-5.8 0l-.5-1a16.5 16.5 0 0 0-4.1 1.4C1.9 9.3 1.2 13.1 1.5 16.8a16.6 16.6 0 0 0 5 2.6l1.1-1.7a10.7 10.7 0 0 1-1.7-.8l.4-.3a11.8 11.8 0 0 0 11.4 0l.4.3c-.5.3-1.1.6-1.7.8l1.1 1.7a16.6 16.6 0 0 0 5-2.6c.4-4.3-.6-8-3-11.4zM8.5 14.5c-1 0-1.8-.9-1.8-2s.8-2 1.8-2 1.8.9 1.8 2-.8 2-1.8 2zm7 0c-1 0-1.8-.9-1.8-2s.8-2 1.8-2 1.8.9 1.8 2-.8 2-1.8 2z"
      />
    </svg>
  )
}

/**
 * «Último usado», en la esquina de arriba del botón con el que se entró la última vez. Va
 * dentro del botón, así que el lector de pantalla lo lee con él: «Continuar con Google
 * Último usado».
 */
export function LastUsed() {
  return <span className="mb-last">{s.lastUsed}</span>
}

interface ProvidersProps {
  /** Los proveedores con su id y su secreto en el servidor (flags.ts los decide, no el cliente). */
  providers: readonly Provider[]
  next: string
  privacyHref: string
  /** Sin página de términos todavía (LEGAL-2), «los términos» va sin enlace. */
  termsHref: string | null
  /** Con qué se entró la última vez en este navegador; solo lo pasa la pantalla de entrar. */
  lastMethod?: LastMethod | null
  /** Al pulsar un proveedor, antes de irse: el registro lo cuenta en Umami. */
  onStart?: (provider: Provider) => void
  /** «o con tu correo» debajo; el registro cerrado por hoy no lo pinta: no hay formulario. */
  divider?: boolean
}

/** «Continuar con Google» y «Continuar con Discord», solo los que el servidor tiene encendidos. */
export function Providers({
  providers,
  next,
  privacyHref,
  termsHref,
  lastMethod = null,
  onStart,
  divider = true,
}: ProvidersProps) {
  const [pending, setPending] = useState<Provider | null>(null)
  const [error, setError] = useState<string>()
  const c = s.socialConsent
  if (providers.length === 0) return null

  async function go(provider: Provider) {
    setPending(provider)
    setError(undefined)
    onStart?.(provider)
    const failure = await startSocial(provider, next)
    // Con éxito la página se va; si no, el botón vuelve y el error se dice.
    if (failure) {
      setError(failure)
      setPending(null)
    }
  }

  return (
    <>
      <div className="mb-providers" role="group" aria-label={s.providersLabel}>
        {providers.includes('google') ? (
          <button
            type="button"
            className="mb-btn mb-btn--google mb-btn--block"
            disabled={pending !== null}
            onClick={() => void go('google')}
          >
            <GoogleMark />
            {s.google}
            {lastMethod === 'google' ? <LastUsed /> : null}
          </button>
        ) : null}
        {providers.includes('discord') ? (
          <button
            type="button"
            className="mb-btn mb-btn--discord mb-btn--block"
            disabled={pending !== null}
            onClick={() => void go('discord')}
          >
            <DiscordMark />
            {s.discord}
            {lastMethod === 'discord' ? <LastUsed /> : null}
          </button>
        ) : null}
      </div>
      <p className="mb-small mb-social-consent">
        {c.before}
        {termsHref ? (
          <a href={termsHref} {...NEW_TAB}>
            {c.terms}
            <NewTabNote />
          </a>
        ) : (
          c.terms
        )}
        {c.between}
        <a href={privacyHref} {...NEW_TAB}>
          {c.privacy}
          <NewTabNote />
        </a>
        {c.after}
      </p>
      {error ? <FormAlert message={error} /> : null}
      {divider ? <p className="mb-divider">{s.orWithEmail}</p> : null}
    </>
  )
}

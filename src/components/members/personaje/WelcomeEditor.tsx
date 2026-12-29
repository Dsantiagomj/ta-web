'use client'

import { useEffect, useRef, useState, type ReactNode } from 'react'

import { track } from '@/lib/analytics/track'
import { afterFirstCharacter, type SignupMethod } from '@/lib/members/client/character'
import type { Theme } from '@/lib/theme/theme'

import { WelcomeRoom } from '../welcome/WelcomeRoom'
import { CharacterForm, draftOf, type Character } from './CharacterForm'
import { personajeStrings as s } from './personaje-strings'

/**
 * La primera vez (S3): la sala, que enseña en vivo el personaje del formulario, y junto a ella
 * lo que cuenta la página (`children`) y el formulario con «Crear personaje» y «Más tarde». Las dos acciones siguen a `next` con una
 * navegación completa, para que la cabecera pinte ya la cabeza del personaje; con Premium, crearlo
 * pasa antes por la oferta de importar sus misiones. Con `signup`, la
 * cuenta se acaba de crear con Google o Discord: se cuenta en Umami una vez y `alta` sale de la
 * URL, para que recargar no la cuente otra vez (ANA-1).
 */
export function WelcomeEditor({
  initial,
  next,
  premium,
  signup = null,
  theme,
  children,
}: {
  initial: Character | null
  next: string
  premium: boolean
  signup?: SignupMethod | null
  theme: Theme
  children?: ReactNode
}) {
  const [draft, setDraft] = useState(() => draftOf(initial))
  const counted = useRef(false)

  // Sincroniza con Umami y con la barra de direcciones del navegador, una sola vez.
  useEffect(() => {
    if (!signup || counted.current) return
    counted.current = true
    track('signup_done', { method: signup })
    const url = new URL(window.location.href)
    url.searchParams.delete('alta')
    window.history.replaceState(window.history.state, '', url.pathname + url.search)
  }, [signup])

  // El nombre del provisional no lo escogió nadie: con él no se saluda.
  const name = draft.name === initial?.name ? '' : draft.name

  return (
    <>
      <WelcomeRoom theme={theme} premium={premium} who={{ ...draft, name }} />
      <div className="mb-hello__panel">
        {children}
        <CharacterForm
          initial={initial}
          creating
          onDraft={setDraft}
          onSaved={({ id }) => window.location.assign(afterFirstCharacter(id, next, premium))}
          secondary={
            <a className="mb-btn mb-btn--ghost" href={next}>
              {s.welcome.later}
            </a>
          }
        />
      </div>
    </>
  )
}

'use client'

import { useEffect, useRef, useState } from 'react'

import { track } from '@/lib/analytics/track'
import { afterFirstCharacter, type SignupMethod } from '@/lib/members/client/character'

import { CharacterForm, CharacterHead, draftOf, type Character } from './CharacterForm'
import { personajeStrings as s } from './personaje-strings'

/**
 * La primera vez (S3): la vista previa del personaje, que cambia en vivo con el formulario, y
 * el formulario con «Crear personaje» y «Más tarde». Las dos acciones siguen a `next` con una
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
}: {
  initial: Character | null
  next: string
  premium: boolean
  signup?: SignupMethod | null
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
  const name = draft.name.trim()

  return (
    <div className="mb-editor">
      <div className="mb-editor__preview" aria-hidden="true">
        <CharacterHead breedId={draft.breedId} gender={draft.gender} />
        <strong className="mb-editor__name">{name || s.previewName}</strong>
        {draft.server && <span className="mb-editor__server">{draft.server}</span>}
      </div>
      <div className="mb-editor__form">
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
    </div>
  )
}

'use client'

import { useState } from 'react'

import { CharacterForm, CharacterHead, draftOf, type Character } from './CharacterForm'
import { personajeStrings as s } from './personaje-strings'

/**
 * La primera vez (S3): la vista previa del personaje, que cambia en vivo con el formulario, y
 * el formulario con «Crear personaje» y «Más tarde». Las dos acciones siguen a `next` con una
 * navegación completa, para que la cabecera pinte ya la cabeza del personaje.
 */
export function WelcomeEditor({ initial, next }: { initial: Character | null; next: string }) {
  const [draft, setDraft] = useState(() => draftOf(initial))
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
          onSaved={() => window.location.assign(next)}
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

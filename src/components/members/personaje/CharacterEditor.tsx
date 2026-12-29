'use client'

import { useState } from 'react'

import { StaticImg } from '@/components/site/StaticImg'
import { breedById, breedImage, type Gender } from '@/lib/members/breeds'
import { characterFigure } from '@/lib/site/character-head'

import { CharacterForm, draftOf, type Character } from './CharacterForm'
import { personajeStrings as s } from './personaje-strings'

/** El personaje de cuerpo entero, o solo su cabeza; nada mientras no tiene clase. */
export function CharacterFigure({
  breedId,
  gender,
  headOnly = false,
}: {
  breedId: number | null
  gender: Gender | null
  headOnly?: boolean
}) {
  const breed = breedById(breedId)
  if (!breed) return null
  const head = breedImage(breed, gender)
  const src = headOnly ? head : (characterFigure(head) ?? head)
  return <StaticImg key={src} src={src} loading="lazy" />
}

/** El formulario del personaje con su figura al lado, que cambia con lo que se elige. */
export function CharacterEditor({
  initial,
  creating,
  onSaved,
  onCancel,
}: {
  initial: Character | null
  creating: boolean
  onSaved: (character: Character) => void
  onCancel?: () => void
}) {
  const [draft, setDraft] = useState(() => draftOf(initial))
  return (
    <div className="mb-char__edition">
      <div className="mb-char__preview" aria-hidden="true">
        <span className="mb-char__stand">
          <CharacterFigure breedId={draft.breedId} gender={draft.gender} />
        </span>
        <b>{draft.name.trim() || s.previewName}</b>
      </div>
      <CharacterForm
        initial={initial}
        creating={creating}
        onSaved={onSaved}
        onCancel={onCancel}
        onDraft={setDraft}
      />
    </div>
  )
}

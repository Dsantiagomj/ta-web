'use client'

import { useId, useRef, useState } from 'react'

import { hasCharacter } from '@/lib/members/client/character'

import { PremiumLock } from '../premium/PremiumLock'
import { CharacterForm, type Character } from './CharacterForm'
import { PersonajeCard } from './PersonajeCard'
import { personajeStrings as s } from './personaje-strings'
import './personajes.css'

/**
 * /cuenta/personaje con varios personajes (S23, S24): una tarjeta por personaje, el candado del
 * hueco sin Premium, la nota del Premium terminado y «Crear otro personaje» con Premium.
 * `writableId` es el único personaje editable sin Premium (lo calcula el servidor con la misma
 * regla que las rutas); `null` con Premium, donde todos se editan.
 */
export function PersonajesList({
  initial,
  premium,
  lapsed,
  writableId,
}: {
  initial: Character[]
  premium: boolean
  lapsed: boolean
  writableId: string | null
}) {
  const [characters, setCharacters] = useState(initial)
  const [adding, setAdding] = useState(false)
  const [notice, setNotice] = useState('')
  const addRef = useRef<HTMLButtonElement>(null)
  const id = useId()
  const created = hasCharacter(characters)
  const list = characters.length > 0 ? characters : [null]
  const isLocked = (character: Character | null) =>
    character !== null && writableId !== null && character.id !== writableId
  const writable = characters.find((c) => c.id === writableId)

  function added(next: Character) {
    setCharacters((all) => [...all, next])
    setAdding(false)
    setNotice(s.addedNotice)
    // El botón se vuelve a mostrar: el foco vuelve a él, no se pierde con el formulario.
    requestAnimationFrame(() => addRef.current?.focus())
  }

  return (
    <>
      <p className="mb-lead">{premium || lapsed ? s.leadMany : s.leadFree}</p>
      {lapsed && writable && (
        <div className="mb-note mb-note--warning" role="note">
          <strong>{s.lapsedTitle}</strong>
          <p>{s.lapsedNote(writable.name)}</p>
        </div>
      )}
      <ul className="mb-chars">
        {list.map((character) => (
          <li
            key={character?.id ?? 'nuevo'}
            className={isLocked(character) ? 'mb-chars__item--locked' : undefined}
          >
            <PersonajeCard
              initial={character}
              locked={isLocked(character)}
              editorId={`${id}-${character?.id ?? 'nuevo'}`}
            />
          </li>
        ))}
      </ul>
      {created && !premium && (
        <div className="mb-chars__rest">
          <PremiumLock variant="slot">{s.slotLock}</PremiumLock>
        </div>
      )}
      {created && premium && (
        <div className="mb-chars__rest">
          {adding && (
            <section className="mb-card mb-char" aria-label={s.add}>
              <CharacterForm
                initial={null}
                creating
                onSaved={added}
                onCancel={() => setAdding(false)}
              />
            </section>
          )}
          <p className="mb-char__saved" role="status">
            {adding ? '' : notice}
          </p>
          {!adding && (
            <div className="mb-chars__add">
              <button
                ref={addRef}
                type="button"
                className="mb-btn mb-btn--primary"
                onClick={() => {
                  setNotice('')
                  setAdding(true)
                }}
              >
                {s.add}
              </button>
            </div>
          )}
        </div>
      )}
    </>
  )
}

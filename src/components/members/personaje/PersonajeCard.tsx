'use client'

import { useEffect, useRef, useState } from 'react'

import { hasCharacter } from '@/lib/members/client/character'

import { LockIcon } from '../row-icons'
import { CharacterForm, CharacterHead, type Character } from './CharacterForm'
import { personajeStrings as s } from './personaje-strings'

export type PersonajeProfile = Character

/**
 * La tarjeta de /cuenta/personaje (S4, S5): la cabeza, el nombre y el servidor, y un solo
 * «Editar personaje» que abre debajo el formulario completo. Sin personaje creado (ninguno, o
 * el provisional sin clase) el formulario sale abierto para crearlo.
 */
export function PersonajeCard({
  initial,
  locked = false,
  editorId = 'mb-char-editor',
}: {
  initial: PersonajeProfile | null
  /** Sin Premium y no es el personaje editable (S23): se ve, pero no se edita. */
  locked?: boolean
  /** Único en la página: la lista pinta una tarjeta por personaje. */
  editorId?: string
}) {
  const created = initial !== null && hasCharacter([initial])
  const [character, setCharacter] = useState(initial)
  const [editing, setEditing] = useState(!created)
  const [notice, setNotice] = useState('')
  // Cada apertura monta un formulario nuevo con lo guardado: cancelar descarta el borrador.
  const [round, setRound] = useState(0)
  const editRef = useRef<HTMLButtonElement>(null)
  const panelRef = useRef<HTMLDivElement>(null)
  // Solo se mueve el foco tras una acción del miembro, no al pintar la página.
  const moveFocus = useRef<'form' | 'edit' | null>(null)
  const isCreated = character !== null && hasCharacter([character])

  // Sincroniza el foco con el DOM al abrir o cerrar el formulario.
  useEffect(() => {
    if (moveFocus.current === 'form') panelRef.current?.querySelector('input')?.focus()
    if (moveFocus.current === 'edit') editRef.current?.focus()
    moveFocus.current = null
  }, [editing])

  function open() {
    setNotice('')
    setRound((n) => n + 1)
    moveFocus.current = 'form'
    setEditing(true)
  }

  function close() {
    moveFocus.current = 'edit'
    setEditing(false)
  }

  function saved(next: Character) {
    setCharacter(next)
    setNotice(s.saved)
    close()
  }

  return (
    <section className="mb-card mb-char" aria-label={character?.name ?? s.createTitle}>
      {isCreated && character ? (
        <div className="mb-char__view">
          <CharacterHead breedId={character.breedId} gender={character.gender} />
          <div className="mb-char__text">
            <h3 className="mb-char__name">{character.name}</h3>
            {character.server && <p className="mb-char__server">{character.server}</p>}
          </div>
          {locked ? (
            <span className="mb-ro">
              <button type="button" className="mb-ro__btn" aria-label={s.readOnly}>
                <LockIcon />
              </button>
              <span className="mb-ro__tip" aria-hidden="true">
                {s.readOnly}
              </span>
            </span>
          ) : (
            <button
              ref={editRef}
              type="button"
              className="mb-btn mb-btn--secondary mb-char__edit"
              onClick={open}
              aria-expanded={editing}
              aria-controls={editorId}
              hidden={editing}
            >
              {s.edit}
            </button>
          )}
        </div>
      ) : (
        <div className="mb-char__intro">
          <h3 className="mb-char__name">{s.createTitle}</h3>
          <p className="mb-lead">{s.createLead}</p>
        </div>
      )}
      {/* Siempre montado, para que los lectores de pantalla anuncien el texto al llegar. */}
      <p className="mb-char__saved" role="status">
        {editing ? '' : notice}
      </p>
      <div ref={panelRef} id={editorId} className="mb-char__editor" hidden={!editing}>
        {/* Montado también cerrado: así sale con su movimiento en vez de desaparecer. */}
        <CharacterForm
          key={round}
          initial={character}
          creating={!isCreated}
          onSaved={saved}
          onCancel={isCreated ? close : undefined}
        />
      </div>
    </section>
  )
}

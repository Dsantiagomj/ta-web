'use client'

import { useEffect, useRef, useState } from 'react'

import { Card } from '@/components/ui/Card'
import { breedById } from '@/lib/members/breeds'
import { hasCharacter } from '@/lib/members/client/character'

import { playAs } from '../room/play-as'
import { LockIcon, PencilIcon } from '../row-icons'
import { CharacterEditor, CharacterFigure } from './CharacterEditor'
import type { Character } from './CharacterForm'
import { personajeStrings as s } from './personaje-strings'
import { regroup } from './regroup'

/** Lo que la lista hace en la tarjeta que se guardó: cerrar el formulario y, ya en su sitio, avisar. */
export type SavedCard = { close: () => void; announce: () => void }

/**
 * La tarjeta de /cuenta/personaje (S4, S5): el personaje de pie, su nombre, su clase y su
 * servidor, y un solo «Editar personaje» que pone en su sitio el formulario completo. Sin personaje creado (ninguno, o
 * el provisional sin clase) el formulario sale abierto para crearlo. El personaje es de la lista
 * (`onSaved`), que lo pone en el grupo de su servidor.
 */
export function PersonajeCard({
  character,
  locked = false,
  grouped = false,
  dense = false,
  active,
  editorId = 'mb-char-editor',
  onSaved,
}: {
  character: Character | null
  /** Sin Premium y no es el personaje editable (S23): se ve, pero no se edita. */
  locked?: boolean
  /** Va bajo el título de su servidor: no lo repite y el nombre baja un nivel. */
  grouped?: boolean
  /** En una lista larga: una fila con su cabeza. */
  dense?: boolean
  /** Si es con quien se juega; sin definir cuando no hay más que uno, y entonces no se elige. */
  active?: boolean
  /** Único en la página: la lista pinta una tarjeta por personaje. */
  editorId?: string
  onSaved: (next: Character, card: SavedCard) => void
}) {
  const isCreated = character !== null && hasCharacter([character])
  const [editing, setEditing] = useState(!isCreated)
  const [notice, setNotice] = useState('')
  // Cada apertura monta un formulario nuevo con lo guardado: cancelar descarta el borrador.
  const [round, setRound] = useState(0)
  const editRef = useRef<HTMLButtonElement>(null)
  const panelRef = useRef<HTMLDivElement>(null)
  // Solo se mueve el foco tras una acción del miembro, no al pintar la página.
  const moveFocus = useRef<'form' | 'edit' | null>(null)
  const Name = grouped ? 'h4' : 'h3'

  // Sincroniza el foco con el DOM al abrir o cerrar el formulario.
  useEffect(() => {
    if (moveFocus.current === 'form') panelRef.current?.querySelector('input')?.focus()
    if (moveFocus.current === 'edit') editRef.current?.focus()
    moveFocus.current = null
  }, [editing])

  // La tarjeta pasa a ocupar la fila entera: las demás se apartan deslizándose.
  function open() {
    moveFocus.current = 'form'
    regroup(() => {
      setNotice('')
      setRound((n) => n + 1)
      setEditing(true)
    })
  }

  function close() {
    moveFocus.current = 'edit'
    setEditing(false)
  }

  function saved(next: Character) {
    onSaved(next, { close, announce: () => setNotice(s.saved) })
  }

  const figure = character && (
    <CharacterFigure breedId={character.breedId} gender={character.gender} headOnly={dense} />
  )
  return (
    <Card
      as="section"
      className="mb-card mb-char"
      data-dense={dense || undefined}
      data-active={active || undefined}
      data-editing={editing || undefined}
      aria-label={character?.name ?? s.createTitle}
    >
      {isCreated && character ? (
        // El formulario trae su propia figura y su nombre: mientras se edita, esto no está.
        <div className="mb-char__view" hidden={editing}>
          {active === undefined ? (
            <span className="mb-char__figure">{figure}</span>
          ) : (
            <button
              type="button"
              className="mb-char__figure"
              aria-label={s.play(character.name)}
              aria-pressed={active}
              onClick={() => !active && playAs(character.id)}
            >
              {figure}
            </button>
          )}
          <div className="mb-char__text">
            {/* Entero, en las líneas que pida: son 40 caracteres como mucho. */}
            <Name className="mb-char__name">{character.name}</Name>
            <p className="mb-char__breed">
              {breedById(character.breedId)?.name}
              {active && (
                <>
                  {' · '}
                  <b>{s.active}</b>
                </>
              )}
            </p>
            {!grouped && character.server && <p className="mb-char__server">{character.server}</p>}
            {/* Uno de antes de pedir el servidor. Bloqueado no se puede editar: no se lo pide. */}
            {!character.server && !locked && !editing && (
              <p className="mb-char__ask">{s.errors.missing_server}</p>
            )}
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
            // Un lápiz redondo, como el candado: un botón con texto le quitaba el ancho al
            // nombre en el móvil (UX-04). La frase sale al pasar el ratón o al enfocarlo.
            <span className="mb-ro">
              <button
                ref={editRef}
                type="button"
                className="mb-ro__btn mb-ro__btn--action mb-char__edit"
                onClick={open}
                aria-label={s.edit}
                aria-expanded={editing}
                aria-controls={editorId}
              >
                <PencilIcon />
              </button>
              <span className="mb-ro__tip" aria-hidden="true">
                {s.edit}
              </span>
            </span>
          )}
        </div>
      ) : (
        <div className="mb-char__intro">
          <Name className="mb-char__name">{s.createTitle}</Name>
          <p className="mb-lead">{s.createLead}</p>
        </div>
      )}
      {/* Siempre montado, para que los lectores de pantalla anuncien el texto al llegar. */}
      <p className="mb-char__saved" role="status">
        {editing ? '' : notice}
      </p>
      <div ref={panelRef} id={editorId} className="mb-char__editor" hidden={!editing}>
        <CharacterEditor
          key={round}
          initial={character}
          creating={!isCreated}
          onSaved={saved}
          onCancel={isCreated ? () => regroup(close) : undefined}
        />
      </div>
    </Card>
  )
}

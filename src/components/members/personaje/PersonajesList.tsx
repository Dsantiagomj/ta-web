'use client'

import { useRouter } from 'next/navigation'
import { useEffect, useId, useRef, useState, type CSSProperties } from 'react'

import { Card } from '@/components/ui/Card'
import {
  afterFirstCharacter,
  hasCharacter,
  PREMIUM_PROFILE_LIMIT,
} from '@/lib/members/client/character'

import { PremiumLock } from '../premium/PremiumLock'
import { LockIcon } from '../row-icons'
import { CharacterForm, type Character } from './CharacterForm'
import { PersonajeCard, type SavedCard } from './PersonajeCard'
import { personajeStrings as s } from './personaje-strings'
import { regroup, useActiveId } from './regroup'
import { serverGroups } from '@/lib/checklists/progress/server-groups'
import './personajes.css'

const HERE = '/cuenta/personaje'

type Row = {
  character: Character | null
  /** El título del servidor, en el primer personaje de cada grupo. */
  title: string | null
  /** Va bajo un título, el suyo o el del primero de su grupo. */
  grouped: boolean
}

/**
 * Las tarjetas en el orden en que se pintan. Los títulos salen con dos servidores o más; uno
 * antiguo sin servidor va el primero y sin título. Si
 * este navegador no sabe cuál es el activo, cuenta el principal, que es con el que se entra.
 */
function rowsOf(characters: Character[], activeId: string | null): Row[] {
  if (characters.length === 0) return [{ character: null, title: null, grouped: false }]
  const active =
    characters.find((c) => c.id === activeId) ??
    characters.find((c) => c.isDefault) ??
    characters[0]!
  const groups = serverGroups(characters, active.id)
  const titled = groups.filter(({ server }) => server !== null).length > 1
  return groups.flatMap(({ server, list }) =>
    list.map((character, n) => ({
      character,
      title: titled && n === 0 ? server : null,
      grouped: titled && server !== null,
    })),
  )
}

const layoutOf = (rows: Row[]) =>
  JSON.stringify(rows.map(({ character, title }) => [title, character?.id]))

/** Los nombres con los que la transición de vista sigue a la tarjeta y a su título. */
const viewNames = ({ character, title }: Row) =>
  ({
    '--vt-char': `personaje-${character?.id ?? 'nuevo'}`,
    '--vt-server': title ? `servidor-${title.replace(/[^\p{L}\d]+/gu, '-')}` : undefined,
  }) as CSSProperties

/**
 * /cuenta/personaje con varios personajes (S23, S24): una tarjeta por personaje, el candado del
 * hueco sin Premium, la nota del Premium terminado y «Crear otro personaje» con Premium, que en
 * `PREMIUM_PROFILE_LIMIT` deja su sitio a un aviso (SA-10). Con personajes en más de un servidor,
 * van bajo el título del suyo. Es una sola lista: así la tarjeta que cambia de grupo se mueve sin
 * volver a montarse, y las demás conservan su formulario abierto.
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
  const router = useRouter()
  const [characters, setCharacters] = useState(initial)
  // El personaje creado en la tarjeta vacía sigue en ella: con otra clave se volvería a montar.
  const [bornHere, setBornHere] = useState<string | null>(null)
  const activeId = useActiveId()
  const [adding, setAdding] = useState(false)
  const [notice, setNotice] = useState('')
  const addRef = useRef<HTMLButtonElement>(null)
  const fullRef = useRef<HTMLDivElement>(null)
  // Solo se mueve el foco tras crear uno, no al pintar la página ni al cancelar.
  const moveFocus = useRef(false)
  const id = useId()
  const created = hasCharacter(characters)
  const full = characters.length >= PREMIUM_PROFILE_LIMIT
  const rows = rowsOf(characters, activeId)
  const keyOf = (character: Character | null) =>
    character && character.id !== bornHere ? character.id : 'nuevo'
  const isLocked = (character: Character | null) =>
    character !== null && writableId !== null && character.id !== writableId
  const writable = characters.find((c) => c.id === writableId)

  // Sincroniza el foco con el DOM al cerrar el formulario. El botón se vuelve a mostrar: el foco
  // vuelve a él, no se pierde con el formulario. Si era el último que cabía, en su sitio está el
  // aviso del tope.
  useEffect(() => {
    if (adding || !moveFocus.current) return
    moveFocus.current = false
    ;(addRef.current ?? fullRef.current)?.focus()
  }, [adding])

  /**
   * Cambia la lista: deslizando las tarjetas si alguna va a otro sitio, o en el acto. El cambio
   * parte de la lista del momento, no de la de cuando se mandó el formulario.
   */
  function show(change: (all: Character[]) => Character[], close: () => void, then = () => {}) {
    const next = rowsOf(change(characters), activeId)
    const apply = () => {
      setCharacters(change)
      close()
    }
    // Uno más al final de la lista sin grupos no mueve a los demás.
    const stays = next.slice(0, rows.length)
    if (layoutOf(stays) !== layoutOf(rows) && characters.length > 0) {
      regroup(apply, then)
    } else {
      apply()
      then()
    }
    // Lo que pinta el servidor con los personajes: la imagen de la cuenta y las importaciones.
    router.refresh()
  }

  function added(next: Character) {
    moveFocus.current = true
    show(
      (all) => [...all, next],
      () => {
        setAdding(false)
        setNotice(s.addedNotice)
      },
    )
  }

  function saved(previous: Character | null, next: Character, card: SavedCard) {
    // El primero: con Premium, la bienvenida ofrece traer sus misiones y vuelve aquí.
    const offer = created ? HERE : afterFirstCharacter(next.id, HERE, premium)
    if (offer !== HERE) {
      window.location.assign(offer)
      return
    }
    if (previous === null) setBornHere(next.id)
    show(
      (all) => (previous === null ? [next] : all.map((c) => (c.id === next.id ? next : c))),
      card.close,
      card.announce,
    )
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
        {rows.map((row) => (
          <li
            key={keyOf(row.character)}
            className={isLocked(row.character) ? 'mb-chars__item--locked' : undefined}
            style={viewNames(row)}
          >
            {row.title && <h3 className="mb-chars__server">{row.title}</h3>}
            <PersonajeCard
              character={row.character}
              locked={isLocked(row.character)}
              grouped={row.grouped}
              editorId={`${id}-${keyOf(row.character)}`}
              onSaved={(next, card) => saved(row.character, next, card)}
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
            <Card as="section" className="mb-card mb-char" aria-label={s.add}>
              <CharacterForm
                initial={null}
                creating
                onSaved={added}
                onCancel={() => setAdding(false)}
              />
            </Card>
          )}
          <p className="mb-char__saved" role="status">
            {adding ? '' : notice}
          </p>
          {!adding && full && (
            // El mismo hueco discontinuo del candado gratis, sin «Ver Premium»: ya lo tiene.
            <div ref={fullRef} className="mb-lock mb-lock--slot" tabIndex={-1}>
              <p className="mb-lock__text">
                <span className="mb-lock__icon">
                  <LockIcon />
                </span>
                <span>{s.premiumFull}</span>
              </p>
            </div>
          )}
          {!adding && !full && (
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

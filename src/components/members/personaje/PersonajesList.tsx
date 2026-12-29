'use client'

import { useRouter } from 'next/navigation'
import { useEffect, useId, useRef, useState, type CSSProperties } from 'react'

import { ChevronIcon } from '@/components/ui/ChevronIcon'
import { Card } from '@/components/ui/Card'
import { serverGroups } from '@/lib/checklists/progress/server-groups'
import { breedById } from '@/lib/members/breeds'
import {
  afterFirstCharacter,
  hasCharacter,
  PREMIUM_PROFILE_LIMIT,
} from '@/lib/members/client/character'
import { fold } from '@/lib/text/fold'

import { PremiumLock } from '../premium/PremiumLock'
import { LockIcon } from '../row-icons'
import { CharacterEditor, CharacterFigure } from './CharacterEditor'
import type { Character } from './CharacterForm'
import { PersonajeCard, type SavedCard } from './PersonajeCard'
import { personajeStrings as s } from './personaje-strings'
import { regroup, useActiveId } from './regroup'
import './personajes.css'

const HERE = '/cuenta/personaje'
/** Hasta aquí caben todos de pie; con más, filas con la cabeza, servidores plegados y buscador. */
const STANDING_MAX = 16

type Row = {
  character: Character | null
  /** El título del servidor, en el primer personaje de cada grupo. */
  title: string | null
  /** Cuántos hay en ese servidor. */
  count: number
  /** Va bajo un título, el suyo o el del primero de su grupo. */
  grouped: boolean
}

/** El activo de este navegador; si no lo sabe, el principal, que es con el que se entra. */
const activeOf = (characters: Character[], activeId: string | null) =>
  characters.find((c) => c.id === activeId) ?? characters.find((c) => c.isDefault) ?? characters[0]

/** Si tiene todas las palabras en su nombre, su clase o su servidor. */
function matches({ name, breedId, server }: Character, query: string): boolean {
  const text = fold(`${name} ${breedById(breedId)?.name ?? ''} ${server ?? ''}`)
  return fold(query)
    .split(/\s+/)
    .every((word) => text.includes(word))
}

/**
 * Las tarjetas en el orden en que se pintan. Los títulos salen con dos servidores o más; uno
 * antiguo sin servidor va el primero y sin título.
 */
function rowsOf(characters: Character[], activeId: string | null): Row[] {
  if (characters.length === 0) return [{ character: null, title: null, count: 0, grouped: false }]
  const groups = serverGroups(characters, activeOf(characters, activeId)?.id ?? null)
  const titled = groups.filter(({ server }) => server !== null).length > 1
  return groups.flatMap(({ server, list }) =>
    list.map((character, n) => ({
      character,
      title: titled && n === 0 ? server : null,
      count: list.length,
      grouped: titled && server !== null,
    })),
  )
}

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
  const active = activeOf(characters, activeId)
  const dense = characters.length > STANDING_MAX
  const [query, setQuery] = useState('')
  const searching = dense && query.trim() !== ''
  // Los servidores que se abrieron o se cerraron a mano; sin tocar, solo está abierto el del activo.
  const [folds, setFolds] = useState<Record<string, boolean>>({})
  const isOpen = (server: string | null) =>
    server === null || (folds[server] ?? server === active?.server)
  /** Si la tarjeta se ve: buscando, las que casan; si no, las de los servidores abiertos. */
  const isShown = ({ character, grouped }: Row) => {
    if (!dense || character === null) return true
    return searching ? matches(character, query) : !grouped || isOpen(character.server)
  }
  const keyOf = (character: Character | null) =>
    character && character.id !== bornHere ? character.id : 'nuevo'
  const isLocked = (character: Character | null) =>
    character !== null && writableId !== null && character.id !== writableId
  const writable = characters.find((c) => c.id === writableId)
  // Alguien por llegar, en el hueco del siguiente: una yopuka a oscuras.
  const silhouette = !dense && (
    <span className="mb-char__figure" aria-hidden="true">
      <CharacterFigure breedId={8} gender="f" />
    </span>
  )

  // Sincroniza el foco con el DOM al cerrar el formulario. El botón se vuelve a mostrar: el foco
  // vuelve a él, no se pierde con el formulario. Si era el último que cabía, en su sitio está el
  // aviso del tope.
  useEffect(() => {
    if (adding || !moveFocus.current) return
    moveFocus.current = false
    ;(addRef.current ?? fullRef.current)?.focus()
  }, [adding])

  /**
   * Cambia la lista deslizando las tarjetas: la que se guarda deja de ocupar la fila entera. Parte
   * de la lista del momento, no de la de cuando se mandó el formulario.
   */
  function show(change: (all: Character[]) => Character[], close: () => void, then = () => {}) {
    regroup(() => {
      setCharacters(change)
      close()
    }, then)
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
      {dense && (
        <label className="mb-chars__search">
          <span className="sr-only">{s.search}</span>
          <input
            type="search"
            className="mb-input"
            placeholder={s.searchHint}
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
        </label>
      )}
      {searching && !rows.some(isShown) && (
        <p className="mb-lead" role="status">
          {s.notFound}
        </p>
      )}
      <ul className="mb-chars" data-dense={dense || undefined}>
        {rows.map((row) => {
          const shown = isShown(row)
          // El título de su servidor va con el primero de la fila, aunque ese no se vea.
          const titled = row.title !== null && !searching
          return (
            <li
              key={keyOf(row.character)}
              className={isLocked(row.character) ? 'mb-chars__item--locked' : undefined}
              style={viewNames(row)}
              hidden={!shown && !titled}
            >
              {titled && (
                <h3 className="mb-chars__server">
                  {dense ? (
                    <button
                      type="button"
                      aria-expanded={isOpen(row.title)}
                      onClick={() => setFolds({ ...folds, [row.title!]: !isOpen(row.title) })}
                    >
                      <ChevronIcon />
                      {row.title}
                      <span>{row.count}</span>
                    </button>
                  ) : (
                    row.title
                  )}
                </h3>
              )}
              <div className="mb-chars__card" hidden={!shown}>
                <PersonajeCard
                  character={row.character}
                  locked={isLocked(row.character)}
                  grouped={row.grouped && !searching}
                  dense={dense}
                  active={characters.length > 1 ? row.character?.id === active?.id : undefined}
                  editorId={`${id}-${keyOf(row.character)}`}
                  onSaved={(next, card) => saved(row.character, next, card)}
                />
              </div>
            </li>
          )
        })}
        {created && !premium && (
          <li className="mb-chars__new mb-chars__new--locked">
            {silhouette}
            <PremiumLock variant="slot">{s.slotLock}</PremiumLock>
          </li>
        )}
        {created && premium && !adding && !full && (
          <li className="mb-chars__new">
            <button
              ref={addRef}
              type="button"
              className="mb-newchar"
              onClick={() =>
                regroup(() => {
                  setNotice('')
                  setAdding(true)
                })
              }
            >
              {silhouette}
              {s.add}
            </button>
          </li>
        )}
      </ul>
      {created && premium && (
        <div className="mb-chars__rest">
          {adding && (
            <Card as="section" className="mb-card mb-char" data-editing aria-label={s.add}>
              <CharacterEditor
                initial={null}
                creating
                onSaved={added}
                onCancel={() => regroup(() => setAdding(false))}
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
        </div>
      )}
    </>
  )
}

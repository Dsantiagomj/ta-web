'use client'

import { useEffect, useId, useRef, useState, type KeyboardEvent, type Ref } from 'react'

import { LockIcon } from '@/components/members/row-icons'
import { localStore } from '@/lib/browser-storage/storage'
import type { Character, Characters } from '@/lib/checklists/progress/character'
import { characterGroups, hasSearch, readRecent } from '@/lib/checklists/progress/character-list'
import { characterListStrings as ls } from '@/lib/checklists/progress/character-list-strings'

import { characterStrings as cs } from './character-strings'

// «Personaje activo» en la escena de la cuenta (PREM-1; DESIGN.md, Character switcher): el nombre
// del activo con «Cambiar», que abre la lista en el centro, y las caras, que cambian de un toque.
// No cambia de personaje: se lo pide a `AccountButton`, que es quien sincroniza.

function Face({ character }: { character: Character }) {
  return (
    <span className="acct-char__face">
      {character.head ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={character.head} alt="" width={64} height={64} />
      ) : (
        character.name.slice(0, 1).toUpperCase()
      )}
    </span>
  )
}

function Name({ character }: { character: Character }) {
  return (
    <span className="acct-char__x">
      <b title={character.name}>{character.name}</b>
      {character.server && <small>{character.server}</small>}
    </span>
  )
}

/** El candado de un personaje de solo ver, con su aviso al pasar o enfocar la fila. */
function Lock({ id }: { id: string }) {
  return (
    <span className="acct-char__lock">
      <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
        <rect x="5" y="10.5" width="14" height="9.5" rx="2.5" />
        <path d="M8.5 10.5V8a3.5 3.5 0 0 1 7 0v2.5" />
      </svg>
      <span className="acct-char__tip" role="tooltip" id={id}>
        {cs.locked}
      </span>
    </span>
  )
}

/** El personaje activo, bajo el nombre de la cuenta: el botón entero abre la lista, o la cierra. */
export function ActiveCharacterRow({
  character,
  open,
  onClick,
  ref,
}: {
  character: Character
  open: boolean
  onClick: () => void
  ref: Ref<HTMLButtonElement>
}) {
  const tip = useId()
  const name = [character.name, character.server].filter(Boolean).join(' · ')
  return (
    <button
      ref={ref}
      type="button"
      className="acct-now"
      aria-expanded={open}
      aria-describedby={character.readOnly ? tip : undefined}
      onClick={onClick}
    >
      <span className="sr-only">{`${cs.title}: `}</span>
      <span className="acct-now__n" title={name}>
        {name}
      </span>{' '}
      {character.readOnly && <Lock id={tip} />}
      <span className="acct-now__go">
        {cs.change}
        <svg viewBox="0 0 16 16" aria-hidden="true" focusable="false">
          <path d="M4 6l4 4 4-4" />
        </svg>
      </span>
    </button>
  )
}

/** Cuántas caras caben en una fila. */
const FACES = 5

/**
 * Las caras: cambian de personaje de un toque. Con más de las que caben, el activo y los últimos
 * usados van primero; los demás están en la lista.
 */
export function CharacterFaces({
  characters,
  busy,
  onPick,
}: {
  characters: Characters
  busy: boolean
  onPick: (id: string) => void
}) {
  // Se quedan en su sitio mientras la escena está abierta, aunque cambie el activo.
  const [ids] = useState(() =>
    (characters.list.length > FACES
      ? characterGroups(characters, readRecent(localStore())).flatMap((group) => group.list)
      : characters.list
    )
      .slice(0, FACES)
      .map((c) => c.id),
  )
  // El que se eligió en la lista y no tenía cara ocupa la última.
  const shown = ids.includes(characters.active)
    ? ids
    : [...ids.slice(0, FACES - 1), characters.active]
  return (
    <div className="acct-faces" role="group" aria-label={cs.faces} aria-busy={busy}>
      {shown.flatMap((id) => {
        const c = characters.list.find((one) => one.id === id)
        if (!c) return []
        const name = [c.name, c.server].filter(Boolean).join(' · ')
        return (
          <button
            key={id}
            type="button"
            aria-pressed={id === characters.active}
            aria-label={c.readOnly ? `${name}. ${cs.locked}` : name}
            title={name}
            onClick={() => onPick(id)}
          >
            <Face character={c} />
            {c.readOnly && <LockIcon />}
          </button>
        )
      })}
    </div>
  )
}

/**
 * La lista: un grupo de radios, el activo con su marca. Un personaje de solo ver lleva el candado
 * y se puede elegir igual (para verlo). Siempre está montada con el menú abierto, fuera de la
 * vista e inerte, para que entre y salga con movimiento.
 */
export function CharacterPicker({
  characters,
  open,
  busy,
  onPick,
  onBack,
}: {
  characters: Characters
  open: boolean
  busy: boolean
  onPick: (id: string) => void
  onBack: () => void
}) {
  const titleId = useId()
  const list = useRef<HTMLDivElement>(null)
  const [query, setQuery] = useState('')
  const long = hasSearch(characters)
  const groups = characterGroups(characters, readRecent(localStore()), query)
  const shown = groups.flatMap((group) => group.list)
  // El tabulador entra en la lista por el activo o, si el buscador lo dejó fuera, por el primero.
  const stop = shown.find((c) => c.id === characters.active) ?? shown[0]

  const radios = () => [...(list.current?.querySelectorAll<HTMLElement>('[role="radio"]') ?? [])]

  // Al entrar, el foco va al personaje activo. `preventScroll`: el panel aún se está deslizando.
  // En el buscador no: en el móvil abriría el teclado encima de la lista.
  useEffect(() => {
    if (!open) return
    list.current
      ?.querySelector<HTMLElement>('[role="radio"][tabindex="0"]')
      ?.focus({ preventScroll: true })
  }, [open])

  function back() {
    setQuery('')
    if (list.current) list.current.scrollTop = 0
    onBack()
  }

  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key === 'Escape') {
      // Aquí Escape deshace un paso: lo escrito y luego la lista. El menú lo cierra el siguiente.
      // Se avisa con `preventDefault`: Next monta React en `document`, donde también escucha el menú,
      // y ahí `stopPropagation` no lo frena.
      event.preventDefault()
      return query ? setQuery('') : back()
    }
    if (!['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) return
    const all = radios()
    const at = all.indexOf(document.activeElement as HTMLElement)
    // Desde el buscador solo baja a la lista: las demás teclas son del texto.
    if (at < 0 && !(event.key === 'ArrowDown' && event.target instanceof HTMLInputElement)) return
    event.preventDefault()
    const next =
      event.key === 'Home'
        ? 0
        : event.key === 'End'
          ? all.length - 1
          : (at + (event.key === 'ArrowDown' ? 1 : all.length - 1)) % all.length
    all[next]?.focus()
  }

  return (
    <div className="acct-pick" data-long={long || undefined} inert={!open} onKeyDown={onKeyDown}>
      <div className="acct-pick__top">
        <button type="button" className="acct-pick__back" aria-label={cs.back} onClick={back}>
          <svg viewBox="0 0 16 16" aria-hidden="true" focusable="false">
            <path d="M10 3L5 8l5 5" />
          </svg>
        </button>
        <p className="acct-pick__t" id={titleId}>
          {cs.title}
        </p>
      </div>
      {long && (
        <label className="who-find">
          <span className="sr-only">{ls.search}</span>
          <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
            <circle cx="11" cy="11" r="7" />
            <path d="M20 20l-4-4" />
          </svg>
          <input
            type="search"
            placeholder={ls.searchHint}
            autoComplete="off"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
        </label>
      )}
      <div
        ref={list}
        className="acct-pick__list"
        role="radiogroup"
        aria-labelledby={titleId}
        aria-busy={busy}
      >
        {groups.map((group) => [
          group.title && (
            <p key={group.title} className="who-group">
              {ls[group.title]}
            </p>
          ),
          ...group.list.map((c) => {
            const on = c.id === characters.active
            const tip = `${titleId}-${c.id}`
            return (
              <button
                key={c.id}
                type="button"
                role="radio"
                aria-checked={on}
                aria-describedby={c.readOnly ? tip : undefined}
                tabIndex={c === stop ? 0 : -1}
                className="acct-char"
                onClick={() => onPick(c.id)}
              >
                <Face character={c} />
                <Name character={c} />
                {c.readOnly && <Lock id={tip} />}
                <span className="acct-char__tick" aria-hidden="true">
                  <svg viewBox="0 0 24 24" focusable="false">
                    <path d="m5 12.5 4.5 4.5L19 7.5" />
                  </svg>
                </span>
              </button>
            )
          }),
        ])}
        {shown.length === 0 && (
          <p className="empty" role="status">
            {ls.none(query.trim())}
          </p>
        )}
      </div>
      {/* Navegación completa, como «Mi cuenta»: /cuenta no lleva anuncios. */}
      {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
      <a className="acct-row acct-pick__more" href="/cuenta/personaje">
        <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
          <circle cx="12" cy="8.5" r="4" />
          <path d="M4.5 20.5c1.2-3.6 4-5.5 7.5-5.5s6.3 1.9 7.5 5.5" />
        </svg>
        {ls.manage}
      </a>
    </div>
  )
}

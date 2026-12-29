'use client'

import {
  useEffect,
  useId,
  useRef,
  useState,
  type KeyboardEvent,
  type Ref,
  type ToggleEvent,
} from 'react'

import { LockIcon } from '@/components/members/row-icons'
import { Disclosure } from '@/components/ui/Disclosure'
import { localStore } from '@/lib/browser-storage/storage'
import type { Character, Characters } from '@/lib/checklists/progress/character'
import { characterGroups, hasSearch, readRecent } from '@/lib/checklists/progress/character-list'
import { characterListStrings as ls } from '@/lib/checklists/progress/character-list-strings'
import { serverGroups } from '@/lib/checklists/progress/server-groups'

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

function Name({ character, server = true }: { character: Character; server?: boolean }) {
  return (
    <span className="acct-char__x">
      <b title={character.name}>{character.name}</b>
      {server && character.server && <small>{character.server}</small>}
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
 * usados van primero, y la última deja su sitio a «+N», que abre la lista con todos.
 */
export function CharacterFaces({
  characters,
  busy,
  onPick,
  onMore,
}: {
  characters: Characters
  busy: boolean
  onPick: (id: string) => void
  onMore: () => void
}) {
  const total = characters.list.length
  const fit = total > FACES ? FACES - 1 : FACES
  // Se quedan en su sitio mientras la escena está abierta, aunque cambie el activo.
  const [ids] = useState(() =>
    (total > FACES
      ? characterGroups(characters, readRecent(localStore())).flatMap((group) => group.list)
      : characters.list
    )
      .slice(0, fit)
      .map((c) => c.id),
  )
  // El que se eligió en la lista y no tenía cara ocupa la última.
  const shown = ids.includes(characters.active)
    ? ids
    : [...ids.slice(0, fit - 1), characters.active]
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
      {total > shown.length && (
        <button type="button" className="acct-faces__more" aria-label={cs.all} onClick={onMore}>
          +{total - shown.length}
        </button>
      )}
    </div>
  )
}

/** Con cuántos personajes, repartidos en varios servidores, cada servidor se pliega en una fila. */
const FOLD_FROM = 17
/** Cuántas caras asoman en la fila de un servidor. */
const PEEK = 4

/**
 * La lista: un grupo de radios, el activo con su marca. Un personaje de solo ver lleva el candado
 * y se puede elegir igual (para verlo). Siempre está montada con el menú abierto, fuera de la
 * vista e inerte, para que entre y salga con movimiento. Con muchos personajes, los últimos usados
 * quedan a la vista y los demás van plegados por servidor, uno abierto a la vez.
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
  const folded =
    !query.trim() &&
    characters.list.length >= FOLD_FROM &&
    new Set(characters.list.map((c) => c.server)).size > 1
  // Sin cambios apuntados todavía no hay «Recientes»: arriba queda solo el activo.
  const top = groups.length > 1 ? groups[0]!.list : shown.slice(0, 1)
  const servers = folded
    ? serverGroups(shown, characters.active)
        .map((group) => ({ ...group, list: group.list.filter((c) => !top.includes(c)) }))
        .filter((group) => group.list.length > 0)
    : []
  // El tabulador entra en la lista por el activo o, si el buscador lo dejó fuera, por el primero.
  const stop = shown.find((c) => c.id === characters.active) ?? shown[0]

  // Los de un servidor plegado no reciben el foco.
  const radios = () =>
    [...(list.current?.querySelectorAll<HTMLElement>('[role="radio"]') ?? [])].filter(
      (radio) => !radio.closest('details:not([open])'),
    )

  // Al entrar, el foco va al personaje activo. `preventScroll`: el panel aún se está deslizando.
  // En el buscador no: en el móvil abriría el teclado encima de la lista.
  useEffect(() => {
    if (!open) return
    list.current
      ?.querySelector<HTMLElement>('[role="radio"][tabindex="0"]')
      ?.focus({ preventScroll: true })
  }, [open])

  const toTop = () => list.current?.scrollTo({ top: 0, behavior: 'instant' })

  function search(text: string) {
    setQuery(text)
    // Los resultados salen desde el principio, aunque la lista estuviera bajada.
    toTop()
  }

  function back() {
    setQuery('')
    list.current?.querySelectorAll('details').forEach((fold) => (fold.open = false))
    toTop()
    onBack()
  }

  /**
   * El servidor que se abre sube al principio de la lista cuando él y el que se cierra dejan de
   * cambiar de tamaño. Se mira el tamaño porque la animación de `::details-content` (ui.css,
   * `fold`) no sale en `getAnimations()` ni avisa con `transitionend`.
   */
  function onToggle(event: ToggleEvent<HTMLDetailsElement>) {
    const fold = event.currentTarget
    if (!fold.open) return
    let quiet: ReturnType<typeof setTimeout> | undefined
    const sizes = new ResizeObserver(() => {
      clearTimeout(quiet)
      quiet = setTimeout(() => {
        sizes.disconnect()
        if (fold.open) list.current?.scrollTo({ top: fold.offsetTop })
      }, 50)
    })
    list.current?.querySelectorAll('details').forEach((each) => sizes.observe(each))
  }

  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key === 'Escape') {
      // Aquí Escape deshace un paso: lo escrito y luego la lista. El menú lo cierra el siguiente.
      // Se avisa con `preventDefault`: Next monta React en `document`, donde también escucha el menú,
      // y ahí `stopPropagation` no lo frena.
      event.preventDefault()
      return query ? search('') : back()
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

  /** `server`: si la fila dice el servidor; dentro de uno, ya lo dice su título. */
  function row(c: Character, server = true) {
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
        <Name character={c} server={server} />
        {c.readOnly && <Lock id={tip} />}
        <span className="acct-char__tick" aria-hidden="true">
          <svg viewBox="0 0 24 24" focusable="false">
            <path d="m5 12.5 4.5 4.5L19 7.5" />
          </svg>
        </span>
      </button>
    )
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
            onChange={(event) => search(event.target.value)}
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
        {folded ? (
          <>
            <p className="who-group">{ls.recent}</p>
            {top.map((c) => row(c))}
            {servers.map(({ server, list }) => (
              <Disclosure
                key={server}
                name={titleId}
                className="acct-pick__fold"
                onToggle={onToggle}
                summary={
                  <>
                    <b>{server ?? cs.noServer}</b>
                    <span className="acct-pick__peek" aria-hidden="true">
                      {list.slice(0, PEEK).map((c) => (
                        <Face key={c.id} character={c} />
                      ))}
                    </span>
                  </>
                }
              >
                <div className="acct-pick__rows">{list.map((c) => row(c, false))}</div>
              </Disclosure>
            ))}
          </>
        ) : (
          groups.map((group) => [
            group.title && (
              <p key={group.title} className="who-group">
                {ls[group.title]}
              </p>
            ),
            ...group.list.map((c) => row(c)),
          ])
        )}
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

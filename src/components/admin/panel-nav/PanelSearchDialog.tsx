'use client'

import { useConfig } from '@payloadcms/ui'
import { useRouter } from 'next/navigation'
import {
  Fragment,
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
  type MouseEvent,
  type ReactNode,
} from 'react'
import { createPortal } from 'react-dom'

import { searchStrings } from '@/lib/admin/nav-strings'
import {
  normalizeSearch,
  searchWords,
  type PanelSearchGroup,
  type PanelSearchResponse,
} from '@/lib/admin/panel-search'

import { NavIcon } from './icons'

// El cuadro de «Buscar en el panel» (S2). Lo que sale lo decide el servidor
// (GET /api/panel-search): aquí solo se pide, con una pausa al escribir, y se pinta agrupado.
// Flechas, Enter y Esc; el ratón también; estados de carga, vacío y error. Se abre y se cierra
// con una animación (_panel-nav.scss).

const DEBOUNCE_MS = 160

type Status = 'loading' | 'ready' | 'error'

/** El texto con la primera palabra de la búsqueda marcada, sin tener en cuenta las tildes. */
function highlight(text: string, word: string | undefined): ReactNode {
  if (!word) return text
  let plain = ''
  const origin: number[] = []
  Array.from(text).forEach((char, index) => {
    const folded = normalizeSearch(char)
    for (let i = 0; i < folded.length; i++) {
      plain += folded[i]
      origin.push(index)
    }
  })
  const at = plain.indexOf(word)
  if (at < 0) return text
  const chars = Array.from(text)
  const start = origin[at]!
  const end = origin[at + word.length - 1]! + 1
  return (
    <>
      {chars.slice(0, start).join('')}
      <mark>{chars.slice(start, end).join('')}</mark>
      {chars.slice(end).join('')}
    </>
  )
}

export default function PanelSearchDialog({
  open,
  onClose,
}: {
  open: boolean
  onClose: () => void
}) {
  const {
    config: {
      routes: { api },
    },
  } = useConfig()
  const router = useRouter()
  const dialog = useRef<HTMLDialogElement>(null)
  const input = useRef<HTMLInputElement>(null)
  const listId = useId()
  const [query, setQuery] = useState('')
  // Lo último que contestó el servidor y para qué consulta; mientras no coincida con la
  // consulta de ahora, se está buscando y los resultados de antes se enseñan atenuados.
  const [settled, setSettled] = useState<{ key: string; failed: boolean } | null>(null)
  const [groups, setGroups] = useState<PanelSearchGroup[]>([])
  const [selected, setSelected] = useState(0)
  const [attempt, setAttempt] = useState(0)

  const flat = useMemo(() => groups.flatMap((group) => group.results), [groups])
  const words = searchWords(query)
  const key = `${attempt}|${query.trim()}`
  const status: Status = settled?.key !== key ? 'loading' : settled.failed ? 'error' : 'ready'

  // Abrir y cerrar el cuadro nativo: el modal atrapa el foco y Esc lo cierra.
  useEffect(() => {
    const element = dialog.current
    if (!element) return
    if (open && !element.open) {
      element.showModal()
      input.current?.focus()
    } else if (!open && element.open) {
      element.close()
    }
  }, [open])

  // Pide los resultados con una pausa al escribir; una petición vieja no pisa a la nueva.
  useEffect(() => {
    if (!open) return
    const controller = new AbortController()
    const timer = setTimeout(
      async () => {
        try {
          const response = await fetch(
            `${api}/panel-search?q=${encodeURIComponent(query.trim())}`,
            { signal: controller.signal, headers: { Accept: 'application/json' } },
          )
          if (!response.ok) throw new Error(String(response.status))
          const body = (await response.json()) as PanelSearchResponse
          setGroups(body.groups)
          setSelected(0)
          setSettled({ key, failed: false })
        } catch (error) {
          if ((error as { name?: string }).name === 'AbortError') return
          setSettled({ key, failed: true })
        }
      },
      query === '' ? 0 : DEBOUNCE_MS,
    )
    return () => {
      clearTimeout(timer)
      controller.abort()
    }
  }, [open, query, attempt, api, key])

  const go = useCallback(
    (href: string) => {
      onClose()
      router.push(href)
    },
    [onClose, router],
  )

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    const count = flat.length
    if (event.key === 'ArrowDown' && count) {
      event.preventDefault()
      setSelected((value) => (value + 1) % count)
    } else if (event.key === 'ArrowUp' && count) {
      event.preventDefault()
      setSelected((value) => (value - 1 + count) % count)
    } else if (event.key === 'Enter' && flat[selected]) {
      event.preventDefault()
      go(flat[selected].href)
    }
  }

  // DOM del navegador: el resultado elegido con las flechas queda siempre a la vista.
  useEffect(() => {
    dialog.current?.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: 'nearest' })
  }, [selected, groups])

  const onLinkClick = (event: MouseEvent<HTMLAnchorElement>, href: string) => {
    // Con Ctrl, Cmd o Mayús el enlace se abre donde Torre quiere, como cualquier enlace.
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.button !== 0) return
    event.preventDefault()
    go(href)
  }

  let index = -1
  const hasResults = flat.length > 0
  const message =
    status === 'loading' && !hasResults
      ? searchStrings.loading
      : status === 'ready' && !hasResults && words.length > 0
        ? searchStrings.empty
        : ''

  return createPortal(
    <dialog
      ref={dialog}
      className="ta-search"
      aria-label={searchStrings.dialogLabel}
      onClose={onClose}
      onClick={(event) => {
        if (event.target === dialog.current) onClose()
      }}
    >
      <div className="ta-search__field">
        <NavIcon name="search" />
        <input
          ref={input}
          type="text"
          role="combobox"
          aria-expanded="true"
          aria-controls={listId}
          aria-activedescendant={hasResults ? `${listId}-${selected}` : undefined}
          aria-autocomplete="list"
          aria-label={searchStrings.dialogLabel}
          autoComplete="off"
          spellCheck={false}
          placeholder={searchStrings.placeholder}
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          onKeyDown={onKeyDown}
        />
      </div>
      <div
        className="ta-search__body"
        id={listId}
        role="listbox"
        aria-label={searchStrings.dialogLabel}
        data-stale={status === 'loading' && hasResults ? 'true' : undefined}
      >
        {status === 'error' ? (
          <div className="ta-search__empty" role="alert">
            <p>{searchStrings.error}</p>
            <button
              type="button"
              className="ta-search__retry"
              onClick={() => setAttempt((v) => v + 1)}
            >
              {searchStrings.retry}
            </button>
          </div>
        ) : (
          groups.map((group) => (
            <Fragment key={group.id}>
              <div className="ta-search__group" role="presentation">
                {group.label}
              </div>
              {group.results.map((result) => {
                index += 1
                const mine = index
                return (
                  <a
                    key={result.id}
                    id={`${listId}-${mine}`}
                    role="option"
                    aria-selected={mine === selected}
                    className="ta-search__option"
                    href={result.href}
                    tabIndex={-1}
                    onMouseMove={() => setSelected(mine)}
                    onClick={(event) => onLinkClick(event, result.href)}
                  >
                    <span className="ta-search__icon">
                      <NavIcon name={result.icon} />
                    </span>
                    <span className="ta-search__text">
                      <strong>{highlight(result.label, words[0])}</strong>
                      {result.detail && <small>{result.detail}</small>}
                    </span>
                  </a>
                )
              })}
            </Fragment>
          ))
        )}
        {message && <div className="ta-search__empty">{message}</div>}
      </div>
      <div className="ta-search__status ta-sr-only" role="status">
        {status === 'ready' ? (hasResults ? searchStrings.count(flat.length) : message) : ''}
      </div>
      <div className="ta-search__foot" aria-hidden="true">
        <span>
          <kbd>↑</kbd>
          <kbd>↓</kbd> {searchStrings.hint.move}
        </span>
        <span>
          <kbd>Enter</kbd> {searchStrings.hint.open}
        </span>
        <span>
          <kbd>Esc</kbd> {searchStrings.hint.close}
        </span>
      </div>
    </dialog>,
    document.body,
  )
}

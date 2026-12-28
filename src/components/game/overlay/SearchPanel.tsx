'use client'

import { useCallback, useEffect, useId, useMemo, useRef, useState, type KeyboardEvent } from 'react'

import type { SearchEntry } from '@/components/site/nav'
import {
  highlight,
  loadEntries,
  searchQuests,
  words,
  type SiteEntries,
} from '@/components/site/search'
import { queryKind } from '@/components/site/search-query'

import type { OpenedGuide } from './guide-stack'
import { overlaySearchStrings as c } from './search-strings'

const LEAVE_MS = 150

/** Lo que el buscador sabe de la ventana. */
export interface SearchProps {
  current: string
  trail: OpenedGuide[]
  hint?: string
  onOpen: OnOpenGuide
}

/** Abre la guía de ese slug en la ventana; devuelve el aviso si no pudo, o null. */
export type OnOpenGuide = (guide: OpenedGuide) => Promise<string | null>

export function SearchIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor">
      <g strokeWidth="2.2" strokeLinecap="round">
        <circle cx="10.5" cy="10.5" r="6.5" />
        <path d="M15.5 15.5L20.5 20.5" />
      </g>
    </svg>
  )
}

function CloseIcon() {
  return (
    <svg viewBox="0 0 16 16" aria-hidden="true">
      <path d="M4 4l8 8M12 4l-8 8" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
    </svg>
  )
}

type Load = { state: 'loading' } | { state: 'ready'; entries: SiteEntries } | { state: 'error' }

/** El índice de la búsqueda de la web, el mismo de la cabecera: se pide al abrir el buscador. */
function useEntries() {
  const [load, setLoad] = useState<Load>({ state: 'loading' })
  const [attempt, setAttempt] = useState(0)
  // La red: el índice se pide una vez por página (loadEntries); «Reintentar» lo pide otra vez.
  useEffect(() => {
    let live = true
    loadEntries().then(
      (entries) => live && setLoad({ state: 'ready', entries }),
      () => live && setLoad({ state: 'error' }),
    )
    return () => {
      live = false
    }
  }, [attempt])
  const retry = () => {
    setLoad({ state: 'loading' })
    setAttempt((n) => n + 1)
  }
  return { load, retry }
}

const slugOf = (entry: SearchEntry) => entry.href.replace(/^\//, '')

/** El nombre con lo buscado marcado, como en la búsqueda de la web. */
function Name({ name, terms }: { name: string; terms: string[] }) {
  return (
    <>
      {highlight(name, terms).map((part, index) =>
        part.mark ? <mark key={index}>{part.text}</mark> : part.text,
      )}
    </>
  )
}

/**
 * El buscador de la ventana de la guía (encima de ella, como los ajustes): busca en las guías de
 * misiones de la web y abre la elegida aquí mismo. Sin nada escrito, las guías que ya pasaron por
 * la ventana, para volver. Las flechas ↑ y ↓ recorren la lista, Enter abre, Escape cierra.
 */
export function SearchPanel({
  win,
  current,
  trail,
  hint = c.hint,
  leaving,
  onOpen,
  onClose,
}: {
  win: Window
  /** El slug de la guía que enseña la ventana. */
  current: string
  trail: OpenedGuide[]
  /** Lo que se explica con el campo vacío; el de la guía, si no. */
  hint?: string
  leaving: boolean
  onOpen: OnOpenGuide
  onClose: () => void
}) {
  const id = useId()
  const input = useRef<HTMLInputElement>(null)
  const [query, setQuery] = useState('')
  const [active, setActive] = useState(0)
  const [opening, setOpening] = useState<string | null>(null)
  const [problem, setProblem] = useState<string | null>(null)
  const { load, retry } = useEntries()
  const kind = queryKind(query)
  const terms = useMemo(() => words(query), [query])

  const found = useMemo(() => {
    if (kind !== 'search' || load.state !== 'ready') return null
    const { items, total } = searchQuests(load.entries, query)
    return { items, many: total > items.length }
  }, [kind, load, query])

  // Lo que se ve en la lista, en orden: las flechas lo recorren así.
  const options: OpenedGuide[] = useMemo(() => {
    if (kind === 'empty') return [...trail].reverse()
    return (found?.items ?? []).map((entry) => ({ slug: slugOf(entry), title: entry.name }))
  }, [kind, trail, found])
  const details = useMemo(
    () => new Map((found?.items ?? []).map((entry) => [slugOf(entry), entry.detail])),
    [found],
  )

  // El DOM de la ventana: el foco entra al campo.
  useEffect(() => input.current?.focus(), [])
  // El teclado de la ventana: Escape cierra.
  useEffect(() => {
    const onKey = (event: globalThis.KeyboardEvent) => {
      if (event.key === 'Escape') onClose()
    }
    win.document.addEventListener('keydown', onKey)
    return () => win.document.removeEventListener('keydown', onKey)
  }, [win, onClose])

  async function open(guide: OpenedGuide) {
    if (opening) return
    if (guide.slug === current) return onClose()
    setProblem(null)
    setOpening(guide.slug)
    const failed = await onOpen(guide)
    setOpening(null)
    if (failed) setProblem(failed)
    else onClose()
  }

  function onKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault()
      if (options.length === 0) return
      const delta = event.key === 'ArrowDown' ? 1 : -1
      setActive((now) => (now + delta + options.length) % options.length)
    } else if (event.key === 'Enter') {
      event.preventDefault()
      const guide = options[active]
      if (guide) void open(guide)
    }
  }

  const listId = `${id}-list`
  const optionId = (index: number) => `${id}-o${index}`
  const status =
    kind === 'empty'
      ? null
      : kind === 'hint'
        ? c.short
        : load.state === 'loading'
          ? c.loading
          : load.state === 'error'
            ? c.failed
            : found && found.items.length === 0
              ? c.none(query.trim())
              : found?.many
                ? c.many
                : null

  return (
    <section
      className="ovset ovs"
      role="dialog"
      aria-label={c.title}
      data-leaving={leaving ? '' : undefined}
      inert={leaving}
    >
      <header className="ovset__top ovs__top">
        <label className="ovs__field">
          <SearchIcon />
          <span className="sr-only">{c.label}</span>
          <input
            ref={input}
            type="search"
            enterKeyHint="go"
            autoComplete="off"
            spellCheck={false}
            placeholder={c.placeholder}
            role="combobox"
            aria-expanded={options.length > 0}
            aria-controls={listId}
            aria-activedescendant={options.length > 0 ? optionId(active) : undefined}
            value={query}
            onChange={(event) => {
              setQuery(event.target.value)
              setActive(0)
              setProblem(null)
            }}
            onKeyDown={onKeyDown}
          />
        </label>
        <button type="button" className="ov__tool" aria-label={c.close} onClick={onClose}>
          <CloseIcon />
        </button>
      </header>
      <div className="ovset__body ovs__body">
        {kind === 'empty' && <p className="ovset__hint ovs__hint">{hint}</p>}
        {options.length > 0 && (
          <>
            <p className="ovs__k" id={`${id}-k`}>
              {kind === 'empty' ? c.here : c.results}
            </p>
            <ul className="ovs__list" role="listbox" id={listId} aria-labelledby={`${id}-k`}>
              {options.map((guide, index) => {
                const here = guide.slug === current
                const busy = opening === guide.slug
                const detail =
                  kind === 'empty'
                    ? guide.slug === trail[0]?.slug
                      ? c.page
                      : undefined
                    : details.get(guide.slug)
                return (
                  <li
                    key={guide.slug}
                    id={optionId(index)}
                    role="option"
                    aria-selected={index === active}
                    aria-busy={busy || undefined}
                    data-here={here ? '' : undefined}
                    onMouseEnter={() => setActive(index)}
                    onClick={() => void open(guide)}
                  >
                    <span className="ovs__name">
                      <Name name={guide.title} terms={kind === 'empty' ? [] : terms} />
                    </span>
                    {(busy || here || detail) && (
                      <span className="ovs__meta">
                        {busy ? c.opening : here ? c.current : detail}
                      </span>
                    )}
                  </li>
                )
              })}
            </ul>
          </>
        )}
        {(status || problem) && (
          <p className="ovs__status" role="status">
            {problem ?? status}
            {load.state === 'error' && kind === 'search' && (
              <>
                {' '}
                <button type="button" className="ovs__retry" onClick={retry}>
                  {c.retry}
                </button>
              </>
            )}
          </p>
        )}
        {kind === 'empty' && trail.length > 1 && <p className="ovset__hint ovs__hint">{c.back}</p>}
      </div>
    </section>
  )
}

/** La lupa de la cabecera de la ventana y su panel, como useSettingsPanel con el engranaje. */
export function useSearchPanel(win: Window, props: SearchProps | null) {
  const [state, setState] = useState<'closed' | 'open' | 'leaving'>('closed')
  const lupa = useRef<HTMLButtonElement>(null)
  const isOpen = state === 'open'
  const close = useCallback(() => setState((now) => (now === 'open' ? 'leaving' : now)), [])
  // La salida animada, y el foco de vuelta a la lupa.
  useEffect(() => {
    if (state !== 'leaving') return
    lupa.current?.focus()
    const timer = setTimeout(() => setState('closed'), LEAVE_MS)
    return () => clearTimeout(timer)
  }, [state])
  if (!props) return { isOpen: false, button: null, panel: null }
  return {
    isOpen,
    button: (
      <button
        type="button"
        className="ov__tool"
        aria-label={c.open}
        title={c.open}
        aria-haspopup="dialog"
        aria-expanded={isOpen}
        ref={lupa}
        onClick={() => setState('open')}
      >
        <SearchIcon />
      </button>
    ),
    panel: state !== 'closed' && (
      <SearchPanel win={win} {...props} leaving={!isOpen} onClose={close} />
    ),
  }
}

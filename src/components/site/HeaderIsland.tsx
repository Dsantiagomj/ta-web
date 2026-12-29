'use client'

import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'

import { runModeScript } from '@/lib/theme/mode-shell'

import { CloseIcon, DoorIcon, SearchIcon } from './icons'
import type { SearchEntry } from './nav'
import type { GuidesState, SiteEntries } from './search'
import { searchDialogStrings } from './search-strings'

const s = searchDialogStrings

/** Lo que tenía el foco al abrir cada diálogo: lo recupera al cerrarlo. */
const openers: { sheet: HTMLElement | null; search: HTMLElement | null } = {
  sheet: null,
  search: null,
}

/** El selector de tema (picker-ui.ts): se carga la primera vez que se usa su botón. */
const themePicker = () => import('../theme-picker/picker-ui')

/**
 * Las escenas de la barra y las franjas del menú (scenes-ui.ts): se cargan la primera vez que el
 * ratón o el foco llegan a la barra, o al abrir el menú.
 */
let scenes: typeof import('./scenes/scenes-ui') | undefined
const loadScenes = () =>
  import('./scenes/scenes-ui').then((ui) => {
    ui.start(document.querySelector<HTMLElement>('[data-site-header]')!)
    return (scenes = ui)
  })

/** El atajo no salta mientras se escribe en un campo. */
const typing = (target: EventTarget | null) =>
  target instanceof HTMLElement &&
  (target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName))

/**
 * La isla de la cabecera (DESIGN.md, Layout: Header y Search dialog). Escucha con
 * delegación: abre las escenas de la barra (scenes/scenes-ui.ts, que las cierra), el menú del móvil
 * y sus franjas, y la búsqueda (Ctrl K o /). La búsqueda
 * encuentra lo que enlaza el menú, las guías de misiones, las páginas de logro publicadas y
 * los metalogros. La primera vez que
 * se abre (nunca al cargar la página) carga con import() la búsqueda y sus resultados
 * (SearchList.tsx y search.ts) y pide el índice de la búsqueda; los guarda en memoria.
 */
export function HeaderIsland({ index }: { index: SearchEntry[] }) {
  const dialog = useRef<HTMLDialogElement>(null)
  const input = useRef<HTMLInputElement>(null)
  const [query, setQuery] = useState('')
  // La búsqueda (search.ts) y el índice de las guías llegan al abrir el diálogo.
  const [search, setSearch] = useState<{
    state: GuidesState
    run?: typeof import('./SearchList')
    entries?: SiteEntries
  }>({ state: 'idle' })
  const results = useMemo(
    () => search.run?.searchSite(index, search.entries, query),
    [search, index, query],
  )

  // Sincroniza con <html>: en una página de error, el modo del visitante antes del primer pintado.
  useLayoutEffect(runModeScript, [])

  // Escucha los clics, las teclas y el foco del documento (delegación).
  useEffect(() => {
    const header = document.querySelector<HTMLElement>('[data-site-header]')
    const sheet = document.getElementById('site-sheet') as HTMLDialogElement | null
    let active = true

    // La búsqueda y el índice de las guías, una vez: al abrir el diálogo por primera vez, o
    // de nuevo si la última vez falló. Con el módulo ya cargado, el menú se busca aunque el
    // índice tarde o falle.
    let request: 'idle' | 'loading' | 'ready' = 'idle'
    const loadGuides = () => {
      if (request !== 'idle') return
      request = 'loading'
      setSearch((current) => ({ ...current, state: 'loading' }))
      import('./SearchList')
        .then(async (run) => {
          if (active) setSearch({ state: 'loading', run })
          const entries = await run.loadEntries()
          request = 'ready'
          if (active) setSearch({ state: 'ready', run, entries })
        })
        .catch(() => {
          request = 'idle'
          if (active) setSearch((current) => ({ ...current, state: 'error' }))
        })
    }

    const openSearch = (from: HTMLElement | null) => {
      if (!dialog.current || dialog.current.open) return
      loadGuides()
      scenes?.close()
      if (sheet?.open) {
        // Lo que abrió la búsqueda queda dentro del menú cerrado: el foco vuelve a lo que
        // abrió el menú, la hamburguesa.
        openers.search = openers.sheet
        openers.sheet = null
        sheet.close()
      } else {
        openers.search = from
      }
      dialog.current.showModal()
      input.current?.focus()
    }

    const onClick = (event: MouseEvent) => {
      const target = event.target as HTMLElement
      const opens = target.closest<HTMLElement>('[data-opens]')
      if (opens) return void loadScenes().then((ui) => ui.toggle(opens))
      const strip = target.closest<HTMLElement>('button.strip__b')
      if (strip) return void loadScenes().then((ui) => ui.toggleStrip(strip))
      const search = target.closest<HTMLElement>('[data-open-search]')
      if (search) return openSearch(search)
      const picker = target.closest<HTMLElement>('.tp-btn')?.parentElement
      if (picker) return void themePicker().then((ui) => ui.toggle(picker))
      const burger = target.closest<HTMLElement>('[data-open-sheet]')
      if (burger && sheet) {
        openers.sheet = burger
        void loadScenes()
        return sheet.showModal()
      }
      if (target.closest('[data-close-sheet]')) return sheet?.close()
      // Un enlace del menú o de la búsqueda cierra su diálogo: el layout sigue montado al
      // navegar con Next y el diálogo se quedaría abierto sobre la página nueva.
      if (target.closest('#site-sheet a')) return sheet?.close()
      if (target.closest('#buscar a')) return dialog.current?.close()
    }

    const onKey = (event: KeyboardEvent) => {
      const k = event.key.toLowerCase()
      if ((k === 'k' && (event.ctrlKey || event.metaKey)) || (k === '/' && !typing(event.target))) {
        // Con otro diálogo abierto (el visor de capturas, el menú del móvil), el atajo no
        // abre un segundo diálogo encima.
        if (document.querySelector('dialog[open]')) return
        event.preventDefault()
        return openSearch(document.activeElement as HTMLElement | null)
      }
      const picker = (event.target as HTMLElement).closest?.('.tp-btn')?.parentElement
      if (picker && (event.key === 'ArrowDown' || event.key === 'ArrowUp')) {
        event.preventDefault()
        const focus = event.key === 'ArrowUp' ? 'last' : 'checked'
        return void themePicker().then((ui) => ui.open(picker, focus))
      }
    }

    const restore = (which: keyof typeof openers) => () => {
      openers[which]?.focus()
      openers[which] = null
    }
    const restoreSheet = restore('sheet')
    const restoreSearch = restore('search')

    // El script del <head> pudo cambiar el tema o el modo desde localStorage: el nombre del
    // engranaje se pone al día.
    const picker = document.querySelector<HTMLElement>('[data-theme-picker]')
    const html = document.documentElement.dataset
    if (
      picker &&
      (picker.dataset.current !== html.theme || picker.dataset.currentMode !== html.mode)
    )
      void themePicker().then((ui) => ui.sync(picker))
    // Las pruebas esperan a esta marca antes de usar el teclado.
    header?.setAttribute('data-ready', '')
    document.addEventListener('click', onClick)
    document.addEventListener('keydown', onKey)
    header?.addEventListener('pointerover', loadScenes, { once: true })
    header?.addEventListener('focusin', loadScenes, { once: true })
    sheet?.addEventListener('close', restoreSheet)
    const search = dialog.current
    search?.addEventListener('close', restoreSearch)
    return () => {
      active = false
      document.removeEventListener('click', onClick)
      document.removeEventListener('keydown', onKey)
      header?.removeEventListener('pointerover', loadScenes)
      header?.removeEventListener('focusin', loadScenes)
      sheet?.removeEventListener('close', restoreSheet)
      search?.removeEventListener('close', restoreSearch)
    }
  }, [])

  // Flechas: del campo al primer resultado y entre resultados.
  function onResultsKey(event: React.KeyboardEvent<HTMLDialogElement>) {
    if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return
    const links = [...(dialog.current?.querySelectorAll<HTMLAnchorElement>('.sdlg__list a') ?? [])]
    if (links.length === 0) return
    event.preventDefault()
    const at = links.indexOf(document.activeElement as HTMLAnchorElement)
    if (at === -1) return links[event.key === 'ArrowDown' ? 0 : links.length - 1].focus()
    const next = at + (event.key === 'ArrowDown' ? 1 : -1)
    if (next < 0) input.current?.focus()
    else links[Math.min(next, links.length - 1)].focus()
  }

  // Sin el motor todavía, la línea solo dice que carga o que falló.
  const status = search.run
    ? search.run.searchStatus({
        query,
        guides: search.state,
        results,
        notes: s,
      })
    : search.state === 'error'
      ? s.guidesError
      : search.state === 'loading'
        ? s.guidesLoading
        : ''

  return (
    <dialog
      ref={dialog}
      className="dlg sdlg"
      id="buscar"
      aria-label={s.label}
      onKeyDown={onResultsKey}
      onClick={(event) => {
        // Un clic en el fondo, fuera de la caja, la cierra.
        if (event.target === dialog.current) dialog.current.close()
      }}
    >
      <form className="sdlg__f" role="search" onSubmit={(event) => event.preventDefault()}>
        <label className="sr-only" htmlFor="buscar-q">
          {s.input}
        </label>
        <SearchIcon className="sdlg__i" />
        <input
          ref={input}
          id="buscar-q"
          type="search"
          autoComplete="off"
          spellCheck={false}
          placeholder={s.placeholder}
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          aria-describedby="buscar-st"
        />
        <button
          type="button"
          className="ib"
          aria-label={s.close}
          onClick={() => dialog.current?.close()}
        >
          <CloseIcon />
        </button>
      </form>
      <p className="sdlg__st" id="buscar-st" role="status">
        {status}
      </p>
      {search.run && (
        <search.run.SearchList
          index={index}
          quests={search.entries?.quests}
          groups={results?.groups ?? []}
          query={query}
          door={<DoorIcon />}
        />
      )}
    </dialog>
  )
}

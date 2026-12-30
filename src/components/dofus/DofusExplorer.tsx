'use client'

import { type FormEvent, type ReactNode, useEffect, useEffectEvent, useRef, useState } from 'react'

import { SearchIcon } from '@/components/site/icons'
import { smoothUpdate } from '@/components/ui/view-transition'
import { matchesDofus, type DofusFilter, type DofusTag } from '@/lib/dofus-guides/index-search'
import { TRAVEL_ATTRIBUTE, TRAVEL_END } from '@/lib/dofus-guides/travel'

import { DofusScene, sceneReady, type SceneDofus, type SceneState } from './DofusScene'
import { dofusIndexIslandStrings as s } from './index-island-strings'

/**
 * Esconde lo que no pasa la búsqueda y el filtro, dentro de una transición de vista: lo que se va
 * se funde y lo que queda se desliza a su sitio (DESIGN.md, Motion). Las tarjetas las pinta el
 * servidor; esto solo cambia su atributo hidden. Devuelve cuántas quedan.
 */
function applyFilter(query: string, filter: DofusFilter): number {
  const cells = [...document.querySelectorAll<HTMLElement>('[data-dofus-list] > li')]
  const visible = cells.map(({ dataset }) =>
    matchesDofus(
      { search: dataset.search ?? '', tag: (dataset.tag || undefined) as DofusTag },
      query,
      filter,
    ),
  )
  smoothUpdate(() => {
    cells.forEach((cell, index) => {
      cell.hidden = !visible[index]
    })
    // «En camino» se va entero cuando no queda ninguno de los suyos.
    const soon = document.querySelector<HTMLElement>('.dsoon')
    if (soon) soon.hidden = !soon.querySelector('li:not([hidden])')
  }, 'guias-dofus')
  return visible.filter(Boolean).length
}

/** El Dofus elegido y la escena, que cambia cuando su paisaje y su huevo ya se pueden pintar. */
function useScene(dofus: SceneDofus[], featured: number) {
  const [pick, setPick] = useState(featured)
  const [state, setState] = useState<SceneState>({ at: featured, turn: 0 })
  const asked = useRef(featured)

  async function choose(next: number, arrived?: true) {
    if (next === asked.current) return
    asked.current = next
    setPick(next)
    await sceneReady(dofus[next]!)
    // Gana el último: si se eligió otro mientras llegaba, este ya no se pinta.
    if (asked.current !== next) return
    setState((now) => {
      if (now.at === next) return now
      return { at: next, turn: now.turn + 1, before: arrived ? undefined : now.at }
    })
  }

  // Al volver de una guía, travel-script.ts ya cambió la escena antes de pintar: aquí se pone el resto,
  // cuando la transición entre las páginas acaba (cambiar lo que viaja la cortaría).
  const arrive = useEffectEvent(() => {
    const slug = document.querySelector<HTMLElement>('.dscene[data-from]')?.dataset.dofus
    const index = dofus.findIndex((one) => one.slug === slug)
    if (index >= 0) void choose(index, true)
  })
  useEffect(() => {
    if (!document.documentElement.hasAttribute(TRAVEL_ATTRIBUTE)) return arrive()
    const control = new AbortController()
    window.addEventListener(TRAVEL_END, () => arrive(), { signal: control.signal })
    return () => control.abort()
  }, [])

  return { pick, state, choose }
}

/**
 * La isla del índice de las guías de Dofus: el buscador, que lleva la escena al primero que
 * encuentra y con Intro abre su guía; la escena, y los filtros de la galería. Lo que no cambia, el
 * título (`head`) y la galería (`children`), llega pintado del servidor. Sin JavaScript se ven la
 * escena del primero y todas las tarjetas.
 */
export function DofusExplorer({
  dofus,
  soon,
  filters,
  featured,
  head,
  children,
}: {
  dofus: SceneDofus[]
  soon: { name: string; search: string }[]
  filters: DofusFilter[]
  featured: number
  head: ReactNode
  children: ReactNode
}) {
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState<DofusFilter>('all')
  const [shown, setShown] = useState<number | null>(null)
  const { pick, state, choose } = useScene(dofus, featured)

  const words = query.trim()
  const find = (text: string) =>
    text.trim() ? dofus.findIndex((one) => matchesDofus(one, text, 'all')) : -1
  const hit = find(query)

  function update(nextQuery: string, nextFilter: DofusFilter) {
    setQuery(nextQuery)
    setFilter(nextFilter)
    const count = applyFilter(nextQuery, nextFilter)
    setShown(nextQuery.trim() || nextFilter !== 'all' ? count : null)
  }
  function search(text: string) {
    update(text, filter)
    const index = find(text)
    if (index >= 0) void choose(index)
  }
  function open(event: FormEvent) {
    event.preventDefault()
    if (hit >= 0) window.location.assign(dofus[hit]!.href)
  }

  const waiting = words ? soon.find((one) => matchesDofus(one, query, 'all')) : undefined
  const hint = !words
    ? ''
    : hit >= 0
      ? s.opens(dofus[hit]!.name)
      : waiting
        ? s.soonFound(waiting.name)
        : s.none(words)

  return (
    <>
      <header className="dhead">
        {head}
        <form className="dhead__q" role="search" onSubmit={open}>
          <label>
            <SearchIcon />
            <span className="sr-only">{s.searchLabel}</span>
            <input
              type="search"
              placeholder={s.search}
              autoComplete="off"
              value={query}
              onChange={(event) => search(event.target.value)}
            />
          </label>
          <p className="dhead__hint" role="status">
            {hint}
          </p>
        </form>
      </header>
      {dofus.length > 0 && (
        <DofusScene
          dofus={dofus}
          pick={pick}
          state={state}
          onPick={(index) => void choose(index)}
        />
      )}
      <div className="dgal">
        <div className="dgal__head">
          <h2 className="dgal__h">{s.all}</h2>
          {filters.length > 0 && (
            <div className="dgal__filters" role="group" aria-label={s.filtersLabel}>
              {filters.map((key) => (
                <button
                  key={key}
                  type="button"
                  aria-pressed={filter === key}
                  onClick={() => update(query, key)}
                >
                  {s.filters[key]}
                </button>
              ))}
            </div>
          )}
          <p className="sr-only" role="status">
            {shown === null || shown === 0 ? '' : s.found(shown)}
          </p>
        </div>
        {shown === 0 && <p className="dgal__none">{s.none(words)}</p>}
        {children}
      </div>
    </>
  )
}

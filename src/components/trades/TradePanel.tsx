'use client'

import { useEffect, useRef, useState } from 'react'

import { say } from '@/components/board/say'
import { SidePanel } from '@/components/board/SidePanel'
import type { Character } from '@/lib/checklists/progress/character'

import { useProgress } from './counts'
import type { TradeEnv } from './env'
import { soulsOnPage } from './souls'
import { tradeStrings as s } from './strings'
import { detailOf, tradesHref } from './trades-url'
import { LIST, type View } from './view'
import { Detail, Finder, isReady, openTitle, TabList, TABS, Tabs, useSearch } from './TradeViews'
import type { TradeDetail, TradeSummary } from './types'
import { useTrades } from './use-trades'
import { saveWay } from './way-back'

// El panel de los intercambios en la lista del Ocre (DESIGN.md, Soul trades): con quién cambiar, los
// cambios propios y las repetidas que se ofrecen, sin salir de la lista.

/** Con qué se abre: cada vez que se pulsa algo es otro. */
export type Start = {
  view: View
  /** Se vuelve de la página de los intercambios: sin animar la entrada. */
  still: boolean
}

export type TradePanelProps = {
  premium: boolean
  character: Character
  summary: TradeSummary | null
  due: boolean
  start: Start
  open: boolean
  onClose: () => void
  /** Algo cambió: el botón y las tarjetas ya no dicen lo que hay. */
  onChange: () => void
  returnFocus: () => void
}

export function TradePanel(props: TradePanelProps) {
  const { premium, character, summary, due, start, open, onClose, onChange, returnFocus } = props
  const [souls] = useState(() => soulsOnPage())
  const progress = useProgress()
  const [view, setView] = useState(start.view)
  const [first, setFirst] = useState<TradeDetail>()
  /** De qué lado llega lo que se enseña. */
  const [dir, setDir] = useState<1 | -1>(1)
  const [version, setVersion] = useState(0)
  const [was, setWas] = useState(start)
  if (was !== start) {
    // Se abrió otra vez, o se pulsó un alma con el panel abierto: todo se pide de nuevo.
    setWas(start)
    setView(start.view)
    setFirst(undefined)
    setVersion(version + 1)
  }
  // Otro personaje cambia otras almas con otra gente; un cambio abierto sigue siendo de quien es.
  const [who, setWho] = useState(character.id)
  if (who !== character.id) {
    setWho(character.id)
    if (!view.trade || view.counter) setView({ ...LIST, tab: view.tab })
  }
  const mine = useTrades(version)
  const dialog = useRef<HTMLDialogElement>(null)
  const title = useRef<HTMLHeadingElement>(null)

  const detail = detailOf(view)
  // Sincroniza el foco del navegador: al abrir algo, el título; al volver, la fila de la que se venía.
  const came = useRef(view)
  useEffect(() => {
    const from = came.current
    came.current = view
    if (detailOf(from) === detailOf(view) || !dialog.current?.open) return
    const of = from.trade ? `[data-trade="${from.trade}"]` : `[data-person="${from.person}"]`
    const row = detailOf(view)
      ? null
      : dialog.current.querySelector<HTMLElement>(`.tb-panel__b ${of} button`)
    ;(row ?? title.current)?.focus({ preventScroll: !row })
  }, [view])

  const env: TradeEnv = {
    premium,
    character,
    souls,
    progress,
    summary,
    mine,
    view,
    version,
    first,
    changed: () => {
      setVersion((before) => before + 1)
      onChange()
    },
    go: (next, fresh) => {
      const to = { ...view, ...next }
      setDir(detailOf(to) ? 1 : -1)
      setFirst(fresh)
      setView(to)
    },
    say,
  }
  const searching = useSearch(env.go)
  const back = () => env.go(view.counter ? { counter: false } : { trade: '', person: '' })

  return (
    <SidePanel
      dialog={dialog}
      title={title}
      label={s.title}
      heading={detail ? openTitle(view) : s.title}
      open={open}
      still={start.still}
      back={detail ? { label: s.back, run: back } : undefined}
      grow={{
        href: tradesHref(view),
        onClick: () =>
          saveWay({
            // Primero: puede traer la dirección de una vuelta anterior.
            ...view,
            href: `${location.pathname}${location.hash}`,
            label: s.backToList,
            y: window.scrollY,
          }),
      }}
      onClose={onClose}
      returnFocus={returnFocus}
    >
      {!detail && (
        <div className="tb-panel__t it-top">
          <Tabs
            tab={view.tab}
            due={due}
            onTab={(tab) => {
              setDir(TABS.indexOf(tab) < TABS.indexOf(view.tab) ? -1 : 1)
              setView({ ...LIST, tab })
            }}
          />
          <Finder env={env} {...searching} />
        </div>
      )}
      {/* Con algo abierto la lista sigue debajo: al volver está donde estaba. */}
      <div key={view.tab} className="tb-panel__b" data-dir={dir} hidden={detail !== ''}>
        {view.tab === 'people' && isReady(env) && (
          <p className="tb-ctx">
            <span>{s.where(character.server!, character.name)}</span>
          </p>
        )}
        <TabList env={env} onList={onClose} {...searching} />
      </div>
      {detail && (
        <div key={detail} className="tb-panel__b" data-dir={dir}>
          <Detail env={env} />
        </div>
      )}
    </SidePanel>
  )
}

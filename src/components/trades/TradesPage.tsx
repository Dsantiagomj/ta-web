'use client'

import { useSearchParams } from 'next/navigation'
import { useEffect, useId, useRef, useState } from 'react'

import { BACK, DOWN, Stroke } from '@/components/board/icons'
import { say } from '@/components/board/say'
import { StaticImg } from '@/components/site/StaticImg'
import {
  charactersOf,
  PICK_CHARACTER_EVENT,
  type Character,
} from '@/lib/checklists/progress/character'
import type { MeProfile } from '@/lib/site/me'

import { useProgress } from './counts'
import type { TradeEnv } from './env'
import type { News } from './news'
import { tradesPageStrings as p } from './page-strings'
import { soulsOf } from './souls'
import { tradeStrings as s } from './strings'
import { detailOf, tradesHref, viewOf } from './trades-url'
import { LIST, type View } from './view'
import { Detail, Finder, NoClass, openTitle, TabList, Tabs, useSearch } from './TradeViews'
import type { Soul, TradeDetail } from './types'
import { activeCharacter, useCharacters } from './use-character'
import { useDue } from './use-news'
import { useSummary } from './use-summary'
import { useTrades } from './use-trades'
import { keepView, useWay } from './way-back'

// La página de los intercambios (C2; DESIGN.md, Soul trades): la lista y, al lado, el cambio o la
// oferta que se arma; en el móvil, en su lugar. Qué se ve va en la dirección (trades-url.ts).

/** Desde aquí caben la lista y lo que se abre de ella (board-page.css). */
const WIDE = '(min-width: 64rem)'

export type TradesPageProps = {
  premium: boolean
  /** Lo que dijo la cuenta al cargar la página. */
  news: News
  profiles: MeProfile[]
  catalog: Omit<Soul, 'search'>[]
  /** La lista de almas publicada, de donde salen. */
  listHref?: string
}

/** Con quién se cambia: con varios que guardan progreso, se elige aquí también. */
function Who({ character, others }: { character: Character; others: Character[] }) {
  const id = useId()
  if (others.length < 2) {
    return <p className="it-char">{p.as(character.name, character.server)}</p>
  }
  return (
    <span className="tb-sel it-char">
      <label className="sr-only" htmlFor={id}>
        {p.character}
      </label>
      <select
        id={id}
        value={character.id}
        onChange={(event) => {
          // Lo cambia el botón de la cuenta, que es quien sincroniza; hasta entonces sigue el de antes.
          const detail = { id: event.target.value }
          const asked = new CustomEvent(PICK_CHARACTER_EVENT, { detail, cancelable: true })
          if (window.dispatchEvent(asked)) say(p.unpicked)
        }}
      >
        {others.map(({ id: one, name, server }) => (
          <option key={one} value={one}>
            {p.as(name, server)}
          </option>
        ))}
      </select>
      <Stroke d={DOWN} />
    </span>
  )
}

/** Lo que se ve ahora según la dirección: tras una espera, la de este pintado ya puede ser vieja. */
const viewNow = (): View => viewOf(new URLSearchParams(window.location.search))

export function TradesPage(props: TradesPageProps) {
  const way = useWay()
  const known = useCharacters()
  const [own] = useState(() => {
    const at = props.profiles.findIndex(({ isDefault }) => isDefault)
    const all = charactersOf(props.profiles)
    return { all, first: all[Math.max(at, 0)] }
  })
  const active = known ? activeCharacter(known) : undefined
  const character = active ?? own.first
  const open = detailOf(viewOf(useSearchParams()))
  return (
    <main
      id="contenido"
      className="tb-page it-page"
      data-section="comunidad"
      data-detail={character && open ? '' : undefined}
    >
      <header className="tb-hero">
        {way && (
          <a className="tb-ret" href={way.href}>
            <Stroke d={BACK} />
            {way.label}
          </a>
        )}
        <h1>{p.title}</h1>
        <p>{p.lead}</p>
      </header>
      {character ? (
        <Window
          {...props}
          character={character}
          active={active?.id}
          others={(known?.list ?? own.all).filter(({ readOnly }) => !readOnly)}
        />
      ) : (
        <section className="tb-win" aria-label={p.window}>
          <NoClass />
        </section>
      )}
    </main>
  )
}

function Window({
  premium,
  news,
  catalog,
  listHref,
  character,
  active,
  others,
}: TradesPageProps & {
  character: Character
  /** El que tiene apuntado este navegador; hasta saberlo, nada. */
  active: string | undefined
  others: Character[]
}) {
  const view = viewOf(useSearchParams())
  const { tab, soul, trade, counter, person } = view
  const detail = detailOf(view)
  const [souls] = useState(() => soulsOf(catalog))
  const progress = useProgress()
  const due = useDue(news)
  const [known, refresh] = useSummary(character.id)
  const summary = known !== null && typeof known === 'object' ? known : null
  const [version, setVersion] = useState(0)
  const mine = useTrades(version)
  /** El que se acaba de ofrecer: el servidor ya lo mandó entero. */
  const [first, setFirst] = useState<TradeDetail>()
  const win = useRef<HTMLElement>(null)
  const heading = useRef<HTMLHeadingElement>(null)
  // El próximo cambio no lo pidió quien mira desde la lista: el foco se queda donde está.
  const quiet = useRef(false)

  /** Cambia la dirección. `history.state.it`: a esto se llegó desde la lista de esta página. */
  const show = (to: View, how: { push?: boolean; quiet?: boolean } = {}) => {
    if (how.quiet && detailOf(to) !== detailOf(viewNow())) quiet.current = true
    const it = how.push || (detailOf(to) !== '' && window.history.state?.it === true)
    window.history[how.push ? 'pushState' : 'replaceState']({ it }, '', tradesHref(to))
  }
  const go: TradeEnv['go'] = (next, fresh) => {
    const from = viewNow()
    const to = { ...from, ...next }
    setFirst(fresh)
    if (detailOf(from) && !detailOf(to) && to.tab === from.tab && to.soul === from.soul) {
      // Donde lo abierto tapa la lista, se vuelve a ella como con la flecha del navegador.
      if (window.history.state?.it === true) return window.history.back()
    }
    show(to, { push: !detailOf(from) && detailOf(to) !== '' && !window.matchMedia(WIDE).matches })
  }
  const back = () => go(viewNow().counter ? { counter: false } : { trade: '', person: '' })

  // Sincroniza el foco del navegador, también con sus flechas de atrás y adelante: al abrir algo, su
  // título; al volver, la fila de la que se venía.
  const came = useRef(view)
  useEffect(() => {
    const from = came.current
    came.current = { tab, soul, trade, counter, person }
    if (detailOf(from) === detail) return
    if (quiet.current) {
      quiet.current = false
      return
    }
    if (detail) {
      heading.current?.focus({ preventScroll: true })
      if (win.current && win.current.getBoundingClientRect().top < 0) win.current.scrollIntoView()
      return
    }
    const of = from.trade ? `[data-trade="${from.trade}"]` : `[data-person="${from.person}"]`
    const row = win.current?.querySelector<HTMLElement>(`${of} button`)
    const pressed = win.current?.querySelector<HTMLElement>('.tb-seg__b[aria-pressed="true"]')
    ;(row ?? pressed)?.focus()
  }, [detail, tab, soul, trade, counter, person])

  // Sincroniza con `sessionStorage`: al volver a la lista del Ocre, el panel enseña lo último de aquí.
  useEffect(
    () => keepView({ tab, soul, trade, counter, person }),
    [tab, soul, trade, counter, person],
  )

  // Sincroniza la dirección con el personaje de este navegador: otro cambia otras almas con otra gente,
  // pero un cambio abierto sigue siendo de quien es. Al cargar aún no se sabe cuál es, y no es otro.
  const was = useRef(active)
  useEffect(() => {
    const before = was.current
    was.current = active ?? before
    if (!before || !active || before === active) return
    const now = viewNow()
    if (!now.trade || now.counter) show({ ...LIST, tab: now.tab }, { quiet: true })
  }, [active])

  const env: TradeEnv = {
    premium,
    character,
    souls,
    progress,
    summary,
    mine,
    view,
    version,
    listHref,
    first,
    changed: () => {
      setVersion((before) => before + 1)
      refresh()
    },
    go,
    say,
  }
  const searching = useSearch(go)
  const finding = soul > 0 || searching.search.text !== ''

  return (
    <>
      <section className="tb-win" aria-label={p.window} ref={win}>
        <div className="tb-bar it-bar">
          <Tabs
            tab={tab}
            due={due}
            onTab={(next) => {
              if (next !== tab) show({ ...LIST, tab: next }, { quiet: true })
            }}
          />
          <Finder env={env} {...searching} />
          <Who character={character} others={others} />
        </div>
        {/* Sin lista que tener al lado, lo que hay ocupa toda la ventana (trades-page.css). */}
        <div className="tb-panes it-panes" data-tab={tab} data-finding={finding ? '' : undefined}>
          <div key={tab} className="tb-panes__l">
            <h2 className="sr-only">{s.tabs[tab]}</h2>
            <TabList env={env} {...searching} />
          </div>
          <div className="tb-panes__r">
            {detail ? (
              <>
                <button type="button" className="tb-ret" onClick={back}>
                  <Stroke d={BACK} />
                  {s.back}
                </button>
                <h2 ref={heading} tabIndex={-1} className="sr-only">
                  {openTitle(view)}
                </h2>
                <div key={detail} className="tb-swap">
                  <Detail env={env} onCancel={back} />
                </div>
              </>
            ) : (
              <div className="tb-pick">
                <StaticImg src="/img/game/piedras-de-alma/gigantesca.webp" width={64} height={64} />
                <p>{tab === 'mine' ? p.pickMine : p.pick}</p>
              </div>
            )}
          </div>
        </div>
      </section>
    </>
  )
}

// Para `React.lazy`.
export default TradesPage

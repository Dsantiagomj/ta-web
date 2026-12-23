'use client'

import { useSearchParams } from 'next/navigation'
import { useEffect, useId, useRef, useState, type ReactNode } from 'react'

import { useToast } from '@/components/offline/use-toast'
import { StaticImg } from '@/components/site/StaticImg'
import { isServer, SERVERS } from '@/lib/members/servers'
import type { MeProfile } from '@/lib/site/me'

import { boardHref, BOARD_PATH, viewOf, type BoardView } from './board-url'
import { BACK, DOWN, Lock, SEARCH, Stroke } from './icons'
import { boardPageStrings as p } from './page-strings'
import { Gate } from './Gate'
import { PostForm, Thread } from './later'
import { NoneMine, PostList } from './PostList'
import { SearchBox } from './SearchBox'
import { boardStrings as s } from './strings'
import { TargetPicker } from './TargetPicker'
import type { BoardPage as Page, BoardTarget, PlaceView, PostDetail, WriteAnswer } from './types'
import { markRead, useUnread } from './unread'
import { useBoardMember } from './use-member'
import { keepView, useWay } from './way-back'

import './board-button.css'
import './board.css'
import './board-page.css'

// La página del tablero (C1; DESIGN.md, Notice board): todos los anuncios y los propios, con el que
// se elige al lado; en el móvil, en su lugar. Qué se ve va en la dirección (board-url.ts).

/** Desde aquí caben la lista y el anuncio (board-page.css). */
const WIDE = '(min-width: 64rem)'

function Select({
  label,
  any,
  value,
  options,
  onChange,
}: {
  label: string
  any: string
  value: string
  options: readonly (readonly [value: string, name: string])[]
  onChange: (value: string) => void
}) {
  const id = useId()
  return (
    <span className="tb-sel">
      <label className="sr-only" htmlFor={id}>
        {label}
      </label>
      <select id={id} value={value} onChange={(event) => onChange(event.target.value)}>
        <option value="">{any}</option>
        {options.map(([one, name]) => (
          <option key={one} value={one}>
            {name}
          </option>
        ))}
      </select>
      <Stroke d={DOWN} />
    </span>
  )
}

/** Un destino elegido a mano, como si fuera un sitio donde solo se puede buscar para él. */
const placeOf = (target: BoardTarget): PlaceView => ({
  kind: 'guide',
  name: target.name,
  href: BOARD_PATH,
  targets: [target],
})

export function BoardPage({
  premium,
  unread: unreadAtLoad,
  profiles,
  levels,
}: {
  premium: boolean
  /** En cuántas de sus conversaciones hay respuestas sin leer. */
  unread: number
  profiles: MeProfile[]
  levels: Record<string, number>
}) {
  const searchId = useId()
  const view = viewOf(useSearchParams())
  const { mine, para, post, form } = view
  /** Lo que hay al lado de la lista: el formulario, un anuncio o nada. */
  const detail = form ? 'form' : post
  const [server, setServer] = useState(() => {
    const own = profiles.find(({ isDefault }) => isDefault)?.server
    return isServer(own) ? own : ''
  })
  const [kind, setKind] = useState('')
  const [search, setSearch] = useState('')
  /** Vacía el buscador al quitar los filtros: es otro. */
  const [cleared, setCleared] = useState(0)
  const [listed, setListed] = useState<{ para: string; page: Page } | null>(null)
  const [version, setVersion] = useState(0)
  const [target, setTarget] = useState<BoardTarget | null>(null)
  /** El recién publicado: el servidor ya lo mandó entero. */
  const [first, setFirst] = useState<PostDetail>()
  const [inside, setInside] = useState(false)
  const [toast, say] = useToast()
  const unread = useUnread(unreadAtLoad)
  const member = useBoardMember(premium, profiles, levels)
  const way = useWay()

  const win = useRef<HTMLElement>(null)
  const heading = useRef<HTMLHeadingElement>(null)
  const publish = useRef<HTMLButtonElement>(null)
  // En pantalla ancha, al llegar se enseña el primero; después, solo lo que se elige. Al filtrar, lo
  // de al lado se queda si cumple los filtros.
  const awaiting = useRef<'arrival' | 'filter' | null>('arrival')
  // El próximo cambio no lo pidió quien mira desde la lista: el foco se queda donde está.
  const quiet = useRef(false)
  const came = useRef(detail)

  // Sincroniza el foco del navegador, también con sus flechas de atrás y adelante: al abrir un
  // anuncio o el formulario, su título; al volver, el anuncio del que se venía.
  useEffect(() => {
    const from = came.current
    came.current = detail
    if (from === detail) return
    if (quiet.current) {
      quiet.current = false
      return
    }
    if (detail) {
      heading.current?.focus({ preventScroll: true })
      if (win.current && win.current.getBoundingClientRect().top < 0) win.current.scrollIntoView()
      return
    }
    const row = win.current?.querySelector<HTMLElement>(`[data-post="${from}"] button`)
    ;(row ?? publish.current)?.focus()
  }, [detail])

  // Sincroniza con `sessionStorage`: al volver al paso, el panel enseña lo último que se vio aquí.
  useEffect(() => keepView({ mine, para, post, form }), [mine, para, post, form])

  /** Cambia la dirección. `history.state.tb`: a este anuncio se llegó desde la lista de esta página. */
  const go = (next: Partial<BoardView>, how: { push?: boolean; quiet?: boolean } = {}) => {
    const to = { ...view, ...next }
    const opens = to.form || to.post !== ''
    if (how.quiet && (to.form ? 'form' : to.post) !== detail) quiet.current = true
    const tb = how.push || (opens && window.history.state?.tb === true)
    window.history[how.push ? 'pushState' : 'replaceState']({ tb }, '', boardHref(to))
  }
  /** Abre algo al lado de la lista; donde la tapa, el botón de atrás del navegador vuelve a ella. */
  const open = (next: Partial<BoardView>) =>
    go(
      { form: false, post: '', ...next },
      { push: detail === '' && !window.matchMedia(WIDE).matches },
    )
  const toList = () => {
    if (window.history.state?.tb === true) window.history.back()
    else go({ form: false, post: '' })
  }
  const show = (tab: boolean) => {
    if (tab === mine) return
    // Lo filtrado que aún no llegó ya no decide qué se abre al lado: la lista es otra.
    awaiting.current = null
    go({ mine: tab, para: '', form: false, post: '' }, { quiet: true })
  }
  const changed = () => setVersion((before) => before + 1)
  /** Lo que cambia un filtro: la próxima lista decide qué queda al lado. */
  const filter =
    <T,>(set: (value: T) => void) =>
    (value: T) => {
      awaiting.current = 'filter'
      set(value)
    }

  const page = listed?.para === para ? listed.page : null
  const place = page?.place
  const filtered = kind !== '' || search !== '' || para !== ''
  const url = mine
    ? '/api/tablero/mios'
    : `/api/tablero?${new URLSearchParams({
        ...(para && { place: para }),
        ...(server && { server }),
        ...(kind && { kind }),
        ...(search && { q: search }),
      })}`

  const published = ({ id, post: fresh, conversation = null }: WriteAnswer) => {
    changed()
    say(s.form.done)
    setTarget(null)
    setInside(true)
    setFirst(typeof fresh === 'object' ? { post: fresh, conversation } : undefined)
    go({ form: false, post: id })
  }
  const pickAgain = () => {
    setTarget(null)
    heading.current?.focus({ preventScroll: true })
  }
  const postForm = (at: PlaceView) => (
    <PostForm
      key={at.targets.length === 1 ? at.targets[0]!.ref : at.href}
      place={at}
      mine={page?.posts.filter((one) => one.mine) ?? []}
      member={member}
      onOpen={(id) => go({ form: false, post: id })}
      onPublished={published}
      onOther={at === place ? undefined : pickAgain}
    />
  )
  const writing = (): ReactNode => {
    if (!premium) {
      return <Gate place={place} onList={page && page.posts.length > 0 ? toList : undefined} />
    }
    if (place) return postForm(place)
    // Falta saber para qué se puede buscar en ese sitio.
    if (para) {
      return (
        <p className="tb-quiet tb-wait" role="status">
          {s.loading}
        </p>
      )
    }
    if (!target) return <TargetPicker onPick={setTarget} />
    return postForm(placeOf(target))
  }

  const tab = (own: boolean) => (
    <button
      type="button"
      className="tb-seg__b"
      aria-pressed={mine === own}
      onClick={() => show(own)}
    >
      {own ? s.tabs.mine : p.all}
      {own && unread && <i className="tb-dot" role="img" aria-label={s.tabs.unread} />}
    </button>
  )

  return (
    <main className="tb-page" data-detail={detail ? '' : undefined}>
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
      <section className="tb-win" aria-label={p.window} ref={win}>
        <div className="tb-bar">
          <div className="tb-seg" role="group" aria-label={s.tabs.label}>
            {tab(false)}
            {tab(true)}
          </div>
          {!mine && (
            <div className="tb-filters" role="search">
              <Select
                label={p.server.label}
                any={p.server.any}
                value={server}
                options={SERVERS.map((one) => [one, one])}
                onChange={filter(setServer)}
              />
              <Select
                label={p.kind.label}
                any={p.kind.any}
                value={kind}
                options={Object.entries(p.kind.options)}
                onChange={filter(setKind)}
              />
              <label className="sr-only" htmlFor={searchId}>
                {p.search.label}
              </label>
              <SearchBox
                key={cleared}
                id={searchId}
                icon={SEARCH}
                placeholder={p.search.placeholder}
                onSearch={filter(setSearch)}
              />
            </div>
          )}
          <button
            type="button"
            ref={publish}
            className="tb-btn"
            data-tone="primary"
            onClick={() => open({ form: true })}
          >
            {!premium && <Lock />}
            {s.publish}
          </button>
        </div>
        {place && (
          <div className="tb-para">
            <p>
              {place.kind === 'step'
                ? p.only.step(place.step, place.checklist, place.name)
                : p.only.guide(place.name)}
            </p>
            <button
              type="button"
              className="tb-btn"
              data-tone="ghost"
              onClick={() => {
                go({ para: '' })
                win.current?.querySelector<HTMLElement>('.tb-seg__b')?.focus()
              }}
            >
              {p.only.all}
            </button>
          </div>
        )}
        <div className="tb-panes">
          <div className="tb-panes__l">
            <PostList
              key={mine ? 'mine' : 'all'}
              url={url}
              wide
              servers={mine || !server}
              current={post}
              version={version}
              onOpen={(one) => {
                setInside(one.inside)
                setFirst(undefined)
                open({ post: one.id })
              }}
              onPage={(fresh) => {
                setListed({ para, page: fresh })
                const [top] = fresh.posts
                const other =
                  awaiting.current === 'filter'
                    ? !fresh.posts.some(({ id }) => id === post)
                    : awaiting.current === 'arrival' && post === ''
                awaiting.current = null
                if (form || !other || !window.matchMedia(WIDE).matches) return
                setInside(top?.inside ?? false)
                go({ post: top?.id ?? '' }, { quiet: true })
              }}
              onMissing={() => go({ para: '' })}
              empty={() =>
                mine ? (
                  <NoneMine premium={premium} />
                ) : (
                  <div className="tb-empty" role="status">
                    {filtered ? (
                      <>
                        <p>
                          <b>{p.none.filtered(server)}</b>
                        </p>
                        <button
                          type="button"
                          className="tb-btn"
                          onClick={() => {
                            filter(setKind)('')
                            setSearch('')
                            setCleared(cleared + 1)
                            go({ para: '' })
                            win.current?.querySelector<HTMLElement>('.tb-seg__b')?.focus()
                          }}
                        >
                          {p.none.clear}
                        </button>
                      </>
                    ) : (
                      <p>
                        <b>{p.none.nobody(server)}</b> {premium ? p.none.premium : p.none.free}
                      </p>
                    )}
                  </div>
                )
              }
            />
          </div>
          <div className="tb-panes__r">
            {detail ? (
              <>
                <button type="button" className="tb-ret" onClick={toList}>
                  <Stroke d={BACK} />
                  {mine ? p.back.mine : para ? p.back.place : p.back.all}
                </button>
                <h2 ref={heading} tabIndex={-1} className={form ? 'tb-form__t' : 'sr-only'}>
                  {form ? s.open.form : inside ? s.open.inside : s.open.post}
                </h2>
                <div key={detail} className="tb-swap">
                  {form ? (
                    writing()
                  ) : (
                    <Thread
                      id={post}
                      first={first?.post.id === post ? first : undefined}
                      here={undefined}
                      member={member}
                      onShown={({ conversation }) => setInside(conversation !== null)}
                      onRead={() => {
                        changed()
                        markRead()
                      }}
                      onChange={changed}
                      onLeave={(text) => {
                        if (text) say(text)
                        changed()
                        toList()
                      }}
                      onFollow={() => {}}
                      say={say}
                    />
                  )}
                </div>
              </>
            ) : (
              <div className="tb-pick">
                <StaticImg src="/img/game/tablero.webp" width={64} height={64} />
                <p>{p.pick}</p>
              </div>
            )}
          </div>
        </div>
      </section>
      <p role="status" className="toast" data-visible={toast ? '' : undefined}>
        {toast}
      </p>
    </main>
  )
}

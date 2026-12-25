'use client'

import { useEffect, useRef, useState } from 'react'

import type { MeProfile } from '@/lib/site/me'

import { boardHref, type BoardView } from './board-url'
import { Gate } from './Gate'
import { Lock } from './icons'
import { lazyPart } from './lazy-part'
import { Thread, waitTexts } from './later'
import { panelStrings as p } from './panel-strings'
import { NoneMine, PostList } from './PostList'
import { say } from './say'
import { SIDE, SidePanel } from './SidePanel'
import { boardStrings as s } from './strings'
import type { BoardPage, BoardPlace, PlaceView, PostDetail, WriteAnswer } from './types'
import { useBoardMember } from './use-member'
import { saveWay, type WayBack } from './way-back'

// El panel lateral del tablero (C1; DESIGN.md, Notice board): los anuncios del paso o de la guía
// donde se abrió y los propios, cada anuncio con su conversación, y publicar uno nuevo.

const PostForm = lazyPart(
  () => import('./PostForm').then((module) => module.PostForm),
  waitTexts(s.form.loading),
)

export type BoardPanelProps = {
  place: BoardPlace
  /** El servidor del personaje principal; `null` si no lo dijo. */
  server: string | null
  premium: boolean
  unread: boolean
  profiles: MeProfile[]
  /** El nivel de cada personaje que ya lo dijo. */
  levels: Record<string, number>
  open: boolean
  /** Se vuelve de la página del tablero: con qué, y sin animar la entrada. */
  back: WayBack | null
  onClose: () => void
  /** Algo cambió en el tablero: el botón ya no dice lo que hay. */
  onChange: () => void
  /** Se leyó una conversación con respuestas nuevas. */
  onRead: () => void
  returnFocus: () => void
}

type Tab = 'here' | 'mine'
type View =
  | { kind: 'list' }
  | { kind: 'form'; place: PlaceView }
  | { kind: 'post'; id: string; inside: boolean; first?: PostDetail }

const LIST: View = { kind: 'list' }

export function BoardPanel(props: BoardPanelProps) {
  const { place, server, premium, unread, open, back, onClose, onChange, onRead, returnFocus } =
    props
  const [tab, setTab] = useState<Tab>('here')
  const [view, setView] = useState<View>(LIST)
  /** De qué lado llega lo que se enseña. */
  const [dir, setDir] = useState<1 | -1>(1)
  /** Lo que hay en el sitio abierto, cuando se sabe. */
  const [here, setHere] = useState<BoardPage | null>(null)
  /** Recién abierto: con un anuncio propio aquí, va directo a él; de vuelta, a lo que se veía. */
  const [direct, setDirect] = useState<'own' | 'form' | null>(null)
  const [version, setVersion] = useState(0)
  // La lista llega de nuevo cada vez que se abre y, en vivo, cuando algo suyo cambia (live.ts).
  const [opened, setOpened] = useState(0)
  const [was, setWas] = useState<{ open: boolean; back: WayBack | null }>({
    open: false,
    back: null,
  })
  if (open !== was.open || back !== was.back) {
    setWas({ open, back })
    if (open) {
      setOpened(opened + 1)
      setTab(back?.mine ? 'mine' : 'here')
      setView(back?.post ? { kind: 'post', id: back.post, inside: true } : LIST)
      setHere(null)
      setDirect(!back ? 'own' : back.form ? 'form' : null)
    }
  }
  // Se eligió otro paso con el panel abierto: enseña los suyos.
  const [shown, setShown] = useState(place)
  if (shown.ref !== place.ref) {
    setShown(place)
    setTab('here')
    setView(LIST)
    setHere(null)
    setDirect(null)
  }
  const dialog = useRef<HTMLDialogElement>(null)
  const title = useRef<HTMLHeadingElement>(null)

  // Sincroniza el foco del navegador: al entrar en un anuncio o en el formulario, el título; al
  // volver, el anuncio del que se venía, si sigue ahí.
  const came = useRef<View>(LIST)
  useEffect(() => {
    const from = came.current
    came.current = view
    if (from === view || !dialog.current?.open) return
    // El mismo anuncio, ya con su conversación: el foco sigue donde se escribe.
    if (from.kind === 'post' && view.kind === 'post' && from.id === view.id) return
    const row =
      view.kind === 'list' && from.kind === 'post'
        ? dialog.current.querySelector<HTMLElement>(`[data-post="${from.id}"] button`)
        : null
    ;(row ?? title.current)?.focus({ preventScroll: !row })
  }, [view])

  const member = useBoardMember(premium, props.profiles, props.levels)
  const go = (next: View) => {
    setDir(next.kind === 'list' ? -1 : 1)
    setView(next)
    setDirect(null)
  }
  /** Cambió algo: el botón y la lista, que sigue debajo, se ponen al día. */
  const changed = () => {
    setVersion((before) => before + 1)
    onChange()
  }
  const openPost = (id: string, inside: boolean) => go({ kind: 'post', id, inside })
  const published = ({ id, post, conversation = null }: WriteAnswer) => {
    changed()
    say(s.form.done)
    go({
      kind: 'post',
      id,
      inside: true,
      first: typeof post === 'object' ? { post, conversation } : undefined,
    })
  }
  const form = (at: PlaceView) =>
    premium ? (
      <PostForm
        place={at}
        mine={here?.posts.filter((post) => post.mine) ?? []}
        member={member}
        onOpen={(id) => openPost(id, true)}
        onPublished={published}
      />
    ) : (
      <Gate place={at} onList={here?.posts.length ? () => go(LIST) : undefined} />
    )

  const pick = (next: Tab) => (
    <button
      type="button"
      className="tb-seg__b"
      aria-pressed={tab === next}
      onClick={() => {
        setDir(next === 'here' ? -1 : 1)
        setTab(next)
      }}
    >
      {next === 'here' ? p.here[place.kind] : s.tabs.mine}
      {next === 'mine' && unread && <i className="tb-dot" role="img" aria-label={s.tabs.unread} />}
    </button>
  )
  const at = `${place.kind}:${place.ref}`
  /** Lo mismo que se ve aquí, en la página del tablero. */
  const big: BoardView = {
    mine: tab === 'mine' && view.kind !== 'form',
    para: at,
    post: view.kind === 'post' ? view.id : '',
    form:
      view.kind === 'form' ||
      (view.kind === 'list' && tab === 'here' && premium && here?.posts.length === 0),
  }
  /** Antes de ir al tablero: a dónde se vuelve, a qué altura y con qué. */
  const leave = () => {
    const from = here?.place
    if (!from) return
    saveWay({
      href: from.href,
      label:
        from.kind === 'step' ? p.backTo.step(from.step, from.checklist) : p.backTo.guide(from.name),
      place: at,
      y: window.scrollY,
      inner: document.querySelector('.ck-step[data-open] .ck-step__scroll')?.scrollTop ?? 0,
      mine: big.mine,
      post: big.post,
      form: big.form,
    })
  }
  const url =
    tab === 'mine'
      ? '/api/tablero/mios'
      : `/api/tablero?${new URLSearchParams({
          place: at,
          ...(server && { server }),
        })}`

  return (
    <SidePanel
      dialog={dialog}
      title={title}
      label={p.title}
      heading={
        view.kind === 'list'
          ? p.title
          : view.kind === 'form'
            ? s.open.form
            : view.inside
              ? s.open.inside
              : s.open.post
      }
      open={open}
      still={back !== null}
      back={view.kind === 'list' ? undefined : { label: s.back, run: () => go(LIST) }}
      grow={{ href: boardHref(big), onClick: leave }}
      onClose={onClose}
      returnFocus={returnFocus}
    >
      {view.kind === 'list' && (
        <div className="tb-panel__t">
          <div className="tb-seg" role="group" aria-label={s.tabs.label}>
            {pick('here')}
            {pick('mine')}
          </div>
        </div>
      )}
      {/* Con un anuncio abierto la lista sigue debajo: al volver está donde estaba. */}
      <div
        key={`${tab}-${place.ref}`}
        className="tb-panel__b"
        data-dir={dir}
        hidden={view.kind !== 'list'}
      >
        {opened > 0 && (
          <PostList
            key={opened}
            url={url}
            wide={tab === 'mine'}
            version={version}
            onOpen={(post) => openPost(post.id, post.inside)}
            onPage={
              tab === 'here'
                ? (page) => {
                    setHere(page)
                    const own = direct === 'own' && page.posts.find((post) => post.mine)
                    if (own) openPost(own.id, true)
                    else if (direct === 'form' && page.place && page.posts.length > 0)
                      go({ kind: 'form', place: page.place })
                    setDirect(null)
                  }
                : undefined
            }
            before={({ place: at }) =>
              tab === 'here' &&
              at && (
                <p className="tb-ctx">
                  <b>{at.kind === 'step' ? p.step(at.step, at.name) : at.name}</b>
                  <span>{p.server(server)}</span>
                </p>
              )
            }
            empty={(page) =>
              tab === 'mine' ? (
                <NoneMine premium={premium} />
              ) : (
                <>
                  <p className="empty">
                    <b>{p.none[place.kind]}</b> {premium && p.none.first}
                  </p>
                  {page.place && form(page.place)}
                </>
              )
            }
          />
        )}
      </div>
      {view.kind !== 'list' && (
        <div
          key={`${opened}-${view.kind === 'post' ? view.id : view.kind}`}
          className="tb-panel__b"
          data-dir={dir}
        >
          {view.kind === 'form' ? (
            form(view.place)
          ) : (
            <Thread
              id={view.id}
              first={view.first}
              here={here?.place?.href}
              member={member}
              onShown={({ conversation }) => {
                const inside = conversation !== null
                if (inside !== view.inside) setView({ ...view, inside })
              }}
              onRead={() => {
                setVersion((before) => before + 1)
                onRead()
              }}
              onChange={changed}
              onLeave={(text) => {
                if (text) say(text)
                changed()
                go(LIST)
              }}
              onFollow={() => !window.matchMedia(SIDE).matches && onClose()}
              say={say}
            />
          )}
        </div>
      )}
      {view.kind === 'list' && here?.place && (
        <div className="tb-panel__f">
          <a className="tb-btn" href={boardHref({})} onClick={leave}>
            {p.all}
          </a>
          {(tab === 'mine' || here.posts.length > 0) && (
            <button
              type="button"
              className="tb-btn"
              data-tone="primary"
              onClick={() => go({ kind: 'form', place: here.place! })}
            >
              {!premium && <Lock />}
              {s.publish}
            </button>
          )}
        </div>
      )}
    </SidePanel>
  )
}

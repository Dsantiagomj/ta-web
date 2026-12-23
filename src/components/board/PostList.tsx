import { useEffect, useEffectEvent, useRef, useState, type ReactNode } from 'react'

import { call } from '@/components/game/comments/call'

import { PostRow } from './PostRow'
import { boardStrings as s } from './strings'
import type { BoardPage, BoardPlace, BoardPost, PlaceView } from './types'

// La lista del panel: los anuncios de un sitio o los propios.

type Loaded = { page: BoardPage; now: number } | 'error'

export function PostList({
  url,
  mine,
  place,
  server,
  premium,
  version,
  onOpen,
  onPage,
  nobody,
}: {
  url: string
  /** Son los de quien mira: manda qué se busca, no quién lo busca. */
  mine: boolean
  place: BoardPlace
  server: string | null
  premium: boolean
  /** Cambia cuando algo de la lista cambió: se vuelve a pedir sin quitar lo que se ve. */
  version: number
  onOpen: (post: BoardPost) => void
  /** Lo que trajo la primera página. */
  onPage?: (page: BoardPage) => void
  /** Lo que sale debajo cuando nadie busca gente aquí. */
  nobody?: (place: PlaceView) => ReactNode
}) {
  const [loaded, setLoaded] = useState<Loaded | null>(null)
  const [attempt, setAttempt] = useState(0)
  const [more, setMore] = useState<'idle' | 'loading' | 'error'>('idle')
  const list = useRef<HTMLUListElement>(null)
  // Si se acaba de pulsar «Reintentar»: el foco no se pierde con el botón.
  const retried = useRef(false)

  const arrived = useEffectEvent((page: BoardPage | null) => {
    if (page) {
      setLoaded({ page, now: Date.now() })
      onPage?.(page)
      // Al volver a pedirla sin red, lo que ya se veía sigue ahí.
    } else setLoaded((before) => before ?? 'error')
  })
  // Sincroniza con la red: pide la primera página al montar, en cada intento y cuando algo cambió.
  useEffect(() => {
    let alive = true
    void call<BoardPage>(url).then(({ status, data }) => {
      if (alive) arrived(status === 200 ? data : null)
    })
    return () => {
      alive = false
    }
  }, [url, attempt, version])

  // Sincroniza el foco del navegador: el «Reintentar» ya no está si acertó.
  useEffect(() => {
    if (!loaded || loaded === 'error') return
    if (retried.current) list.current?.focus()
    retried.current = false
  }, [loaded])

  if (loaded === null) {
    return (
      <p className="tb-quiet tb-wait" role="status">
        {s.loading}
      </p>
    )
  }
  if (loaded === 'error') {
    return (
      <div className="tb-empty" role="alert">
        <p>
          <b>{s.failed}</b>
        </p>
        <button
          type="button"
          className="tb-btn"
          onClick={() => {
            retried.current = true
            setLoaded(null)
            setAttempt(attempt + 1)
          }}
        >
          {s.retry}
        </button>
      </div>
    )
  }

  const { page, now } = loaded
  const showMore = async () => {
    setMore('loading')
    const { status, data } = await call<BoardPage>(
      `${url}&${new URLSearchParams({ cursor: page.next! })}`,
    )
    if (status !== 200 || !data) return setMore('error')
    setMore('idle')
    // Lo publicado entre una página y otra corre la lista: lo que ya está no se repite.
    const known = new Set(page.posts.map(({ id }) => id))
    const fresh = data.posts.filter(({ id }) => !known.has(id))
    setLoaded({ page: { ...page, posts: [...page.posts, ...fresh], next: data.next }, now })
  }

  return (
    <>
      {!mine && page.place && (
        <p className="tb-ctx">
          <b>
            {page.place.kind === 'step'
              ? s.step(page.place.step, page.place.name)
              : page.place.name}
          </b>
          <span>{s.server(server)}</span>
        </p>
      )}
      {page.posts.length > 0 ? (
        <ul className="tb-list" ref={list} tabIndex={-1}>
          {page.posts.map((post) => (
            <PostRow key={post.id} post={post} wide={mine} now={now} onOpen={onOpen} />
          ))}
        </ul>
      ) : mine ? (
        <div className="tb-empty">
          <p>
            <b>{s.noneMine.lead}</b> {premium ? s.noneMine.premium : s.noneMine.free}
          </p>
        </div>
      ) : (
        <>
          <p className="tb-none">
            <b>{s.none[place.kind]}</b> {premium && s.none.first}
          </p>
          {page.place && nobody?.(page.place)}
        </>
      )}
      {page.next && (
        <div className="tb-more-posts">
          {more === 'error' && (
            <p className="tb-err" role="alert">
              {s.failed}
            </p>
          )}
          <button
            type="button"
            className="tb-btn"
            aria-disabled={more === 'loading'}
            onClick={() => more !== 'loading' && void showMore()}
          >
            {more === 'loading' ? s.loadingMore : s.more}
          </button>
        </div>
      )}
    </>
  )
}

import { useEffect, useRef, useState } from 'react'

import { call } from '@/components/game/comments/call'

import { PostRow } from './PostRow'
import { boardStrings as s } from './strings'
import type { BoardPage, BoardPlace } from './types'

// La lista del panel: los anuncios de un sitio o los propios.

type Loaded = { page: BoardPage; now: number } | 'error'

export function PostList({
  url,
  mine,
  place,
  server,
  premium,
}: {
  url: string
  /** Son los de quien mira: manda qué se busca, no quién lo busca. */
  mine: boolean
  place: BoardPlace
  server: string | null
  premium: boolean
}) {
  const [loaded, setLoaded] = useState<Loaded | null>(null)
  const [attempt, setAttempt] = useState(0)
  const [more, setMore] = useState<'idle' | 'loading' | 'error'>('idle')
  const list = useRef<HTMLUListElement>(null)
  // Si se acaba de pulsar «Reintentar»: el foco no se pierde con el botón.
  const retried = useRef(false)

  // Sincroniza con la red: pide la primera página al montar y en cada intento.
  useEffect(() => {
    let alive = true
    void call<BoardPage>(url).then(({ status, data }) => {
      if (!alive) return
      setLoaded(status === 200 && data ? { page: data, now: Date.now() } : 'error')
    })
    return () => {
      alive = false
    }
  }, [url, attempt])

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
            <PostRow key={post.id} post={post} wide={mine} now={now} />
          ))}
        </ul>
      ) : mine ? (
        <div className="tb-empty">
          <p>
            <b>{s.noneMine.lead}</b> {premium ? s.noneMine.premium : s.noneMine.free}
          </p>
        </div>
      ) : (
        <p className="tb-none">
          <b>{s.none[place.kind]}</b>
        </p>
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

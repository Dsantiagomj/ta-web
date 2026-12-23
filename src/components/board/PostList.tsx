import { useEffect, useEffectEvent, useRef, useState, type ReactNode } from 'react'

import { call } from '@/components/game/comments/call'

import { PostRow } from './PostRow'
import { boardStrings as s } from './strings'
import type { BoardPage, BoardPost } from './types'

// Una lista de anuncios, los de un sitio, los del tablero o los propios: pide, reintenta y trae más.
// Quien la usa dice qué va encima y qué sale cuando no hay ninguno.

/** Sin ningún anuncio propio ni conversación. */
export const NoneMine = ({ premium }: { premium: boolean }) => (
  <div className="tb-empty">
    <p>
      <b>{s.noneMine.lead}</b> {premium ? s.noneMine.premium : s.noneMine.free}
    </p>
  </div>
)

type Loaded = { page: BoardPage; now: number; url: string } | 'error'

export function PostList({
  url,
  wide,
  servers,
  current,
  version,
  onOpen,
  onPage,
  onMissing,
  before,
  empty,
}: {
  url: string
  /** Manda qué se busca, no quién lo busca. */
  wide: boolean
  /** Mezcla servidores. */
  servers?: boolean
  /** El que está abierto al lado. */
  current?: string
  /** Cambia cuando algo de la lista cambió: se vuelve a pedir sin quitar lo que se ve. */
  version: number
  onOpen: (post: BoardPost) => void
  /** Lo que trajo la primera página. */
  onPage?: (page: BoardPage) => void
  /** Lo que se pedía ya no está en la web. */
  onMissing?: () => void
  before?: (page: BoardPage) => ReactNode
  empty: (page: BoardPage) => ReactNode
}) {
  const [loaded, setLoaded] = useState<Loaded | null>(null)
  const [attempt, setAttempt] = useState(0)
  const [more, setMore] = useState<'idle' | 'loading' | 'error'>('idle')
  const list = useRef<HTMLUListElement>(null)
  // Si se acaba de pulsar «Reintentar»: el foco no se pierde con el botón.
  const retried = useRef(false)

  const arrived = useEffectEvent((status: number, page: BoardPage | null) => {
    if (status === 200 && page) {
      setLoaded({ page, now: Date.now(), url })
      onPage?.(page)
    } else if ((status === 404 || status === 400) && onMissing) onMissing()
    else {
      // Al volver a pedir la misma sin red, lo que ya se veía sigue ahí; con otros filtros, no vale.
      setLoaded((old) => (old && old !== 'error' && old.url === url ? old : 'error'))
    }
  })
  // Sincroniza con la red: pide la primera página al montar, en cada intento y cuando algo cambió.
  useEffect(() => {
    let alive = true
    void call<BoardPage>(url).then(({ status, data }) => {
      if (alive) arrived(status, data)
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
    setLoaded({ page: { ...page, posts: [...page.posts, ...fresh], next: data.next }, now, url })
  }

  return (
    <>
      {before?.(page)}
      {page.posts.length > 0 ? (
        <ul className="tb-list" ref={list} tabIndex={-1}>
          {page.posts.map((post) => (
            <PostRow
              key={post.id}
              post={post}
              wide={wide}
              current={post.id === current}
              here={page.place?.href}
              server={servers}
              now={now}
              onOpen={onOpen}
            />
          ))}
        </ul>
      ) : (
        empty(page)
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

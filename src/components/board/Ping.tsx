import { useEffect, useEffectEvent, useRef, useState } from 'react'
import { createPortal } from 'react-dom'

import { StaticImg } from '@/components/site/StaticImg'
import { localStore, readText, writeText } from '@/lib/browser-storage/storage'

import './board-button.css'
import './reply-notice.css'

// El aviso de algo que hizo otra persona, en el tablero (ReplyNotice.tsx) o en los intercambios
// (TradeNotice.tsx): una vez cada cosa, al abrir una página o en cuanto llega (DESIGN.md, Notice board).

export type PingNews = {
  id: string
  head: string | null
  title: string
  /** De qué anuncio. */
  about?: string
  text: string
  href: string
}

type PingProps = {
  /** Lo último sin ver, por orden: sale lo primero que no se haya avisado. */
  all: PingNews[]
  /** Dónde se apunta en este navegador lo que ya salió. */
  seenKey: string
  strings: { label: string; open: string; later: string }
  onOpen: () => void
}

/** Lo que se queda a la vista si nadie lo toca. */
const SHOWN_MS = 12_000

/** Cuántos avisos se recuerdan: lo que ya salió puede volver a ser lo último al leer otra cosa. */
const REMEMBERED = 20

/** El que se ve ahora: comparten sitio, y el otro espera a la página siguiente. */
let showing: object | null = null

/** Lo primero que no se ha avisado, y queda como avisado. */
function next(all: PingNews[], key: string): PingNews | undefined {
  const saved = readText(localStore(), key)
  // Sin poder recordar que ya salió, saldría en cada página: mejor ninguno.
  if (saved === undefined) return
  const seen = saved?.split(' ') ?? []
  const news = all.find(({ id }) => !seen.includes(id))
  // Con el almacenamiento lleno sale otra vez en la página siguiente.
  if (news) writeText(localStore(), key, [news.id, ...seen].slice(0, REMEMBERED).join(' '))
  return news
}

export function Ping({ all, seenKey, strings: s, onOpen }: PingProps) {
  const [news, setNews] = useState<PingNews>()
  const [shown, setShown] = useState(false)
  const [held, setHeld] = useState(false)
  const root = useRef<HTMLElement>(null)

  const tell = useEffectEvent(() => {
    if ((showing && showing !== root) || document.querySelector('dialog:modal')) return
    const unseen = next(all, seenKey)
    if (!unseen) return
    showing = root
    setNews(unseen)
    setShown(true)
  })
  const ids = all.map(({ id }) => id).join(' ')
  // Sincroniza con el navegador: lo que ya se avisó, y si algo tapa la página ahora. Tapado no se
  // podría pulsar: queda para la siguiente. Leer otra vez lo mismo no cambia lo que se ve.
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    tell()
  }, [ids])

  // Sincroniza con el otro aviso de la página: al irse este, el sitio queda libre.
  useEffect(() => {
    if (!shown) return
    return () => {
      if (showing === root) showing = null
    }
  }, [shown])

  // Sincroniza con el reloj: se va solo, salvo mientras se mira o se recorre con el teclado.
  useEffect(() => {
    if (!shown || held) return
    const timer = setTimeout(() => setShown(false), SHOWN_MS)
    return () => clearTimeout(timer)
  }, [news, shown, held])

  return createPortal(
    <section
      ref={root}
      className="tb-ping"
      aria-label={s.label}
      data-visible={shown ? '' : undefined}
      onPointerEnter={() => setHeld(true)}
      onPointerLeave={() => setHeld(root.current?.contains(document.activeElement) ?? false)}
      onFocus={() => setHeld(true)}
      onBlur={(event) => setHeld(event.currentTarget.contains(event.relatedTarget))}
    >
      {news?.head && (
        <span className="tb-face tb-face--md">
          <StaticImg src={news.head} width={64} height={64} />
        </span>
      )}
      <div>
        {/* La región ya está cuando llega el texto: así un lector de pantalla lo dice. */}
        <div role="status">
          {news && (
            <>
              <p>
                <b>{news.title}</b>
                {news.about && <span>{news.about}</span>}
              </p>
              <p className="tb-ping__d">{news.text}</p>
            </>
          )}
        </div>
        <div className="tb-ping__a">
          <a className="tb-btn" data-tone="primary" href={news?.href} onClick={onOpen}>
            {s.open}
          </a>
          <button
            type="button"
            className="tb-btn"
            data-tone="ghost"
            onClick={() => {
              setShown(false)
              document.querySelector<HTMLElement>('.acct-btn')?.focus({ preventScroll: true })
            }}
          >
            {s.later}
          </button>
        </div>
      </div>
    </section>,
    document.body,
  )
}

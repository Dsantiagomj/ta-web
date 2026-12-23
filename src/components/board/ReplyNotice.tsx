import { useEffect, useEffectEvent, useRef, useState } from 'react'
import { createPortal } from 'react-dom'

import { StaticImg } from '@/components/site/StaticImg'
import { BOARD_SEEN_KEY } from '@/lib/browser-storage/keys'
import { localStore, readText, writeText } from '@/lib/browser-storage/storage'
import type { MeAdded, MeReply } from '@/lib/site/me'

import { boardHref } from './board-url'
import { replyNoticeStrings as s } from './notice-strings'
import { forgetWay } from './way-back'

import './board-button.css'
import './reply-notice.css'

// «Kiwi te sumó al grupo» o «Bruma te respondió»: lo último sin ver, una vez cada cosa, al abrir una
// página (DESIGN.md, Notice board). Lo trae /api/me y se baja solo si hay algo que decir. No es un correo ni
// pregunta cada poco: si llega algo más con la página abierta, sale en la siguiente.

/** Lo que se queda a la vista si nadie lo toca. */
const SHOWN_MS = 12_000

/** Cuántos avisos se recuerdan: lo que ya salió puede volver a ser lo último al leer otra cosa. */
const REMEMBERED = 20

/** Lo primero que no se ha avisado, y queda como avisado. */
function next(all: (MeAdded | MeReply | undefined)[]): MeAdded | MeReply | undefined {
  const saved = readText(localStore(), BOARD_SEEN_KEY)
  // Sin poder recordar que ya salió, saldría en cada página: mejor ninguno.
  if (saved === undefined) return
  const seen = saved?.split(' ') ?? []
  const news = all.find((one) => one && !seen.includes(one.id))
  // Con el almacenamiento lleno sale otra vez en la página siguiente.
  if (news) {
    writeText(localStore(), BOARD_SEEN_KEY, [news.id, ...seen].slice(0, REMEMBERED).join(' '))
  }
  return news
}

export function ReplyNotice({ latest, added }: { latest?: MeReply; added?: MeAdded }) {
  const [news, setNews] = useState<MeAdded | MeReply>()
  const [shown, setShown] = useState(false)
  const [held, setHeld] = useState(false)
  const root = useRef<HTMLElement>(null)

  const tell = useEffectEvent(() => {
    if (document.querySelector('dialog:modal')) return
    const unseen = next([added, latest])
    if (!unseen) return
    setNews(unseen)
    setShown(true)
  })
  // Sincroniza con el navegador: lo que ya se avisó, y si algo tapa la página ahora. Tapado no se
  // podría pulsar: queda para la siguiente. Leer otra vez lo mismo no cambia lo que se ve.
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    tell()
  }, [added?.id, latest?.id])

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
                <b>{'body' in news ? s.replied(news.name) : s.added(news.name)}</b>
                <span>{news.target}</span>
              </p>
              <p className="tb-ping__d">{'body' in news ? news.body : s.addedHow}</p>
            </>
          )}
        </div>
        <div className="tb-ping__a">
          <a
            className="tb-btn"
            data-tone="primary"
            href={boardHref({ mine: true, post: news?.post })}
            onClick={forgetWay}
          >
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

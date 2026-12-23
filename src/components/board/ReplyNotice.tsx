import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'

import { StaticImg } from '@/components/site/StaticImg'
import { BOARD_SEEN_KEY } from '@/lib/browser-storage/keys'
import { localStore, readText, writeText } from '@/lib/browser-storage/storage'
import type { MeReply } from '@/lib/site/me'

import { boardHref } from './board-url'
import { replyNoticeStrings as s } from './notice-strings'
import { forgetWay } from './way-back'

import './board-button.css'
import './reply-notice.css'

// «Bruma te respondió»: la última respuesta sin leer, una vez cada una, al abrir una página
// (DESIGN.md, Notice board). La trae /api/me y se baja solo si hay algo que decir. No es un correo ni
// pregunta cada poco: si llega otra con la página abierta, sale en la siguiente.

/** Lo que se queda a la vista si nadie lo toca. */
const SHOWN_MS = 12_000

function seen(id: string): boolean {
  const last = readText(localStore(), BOARD_SEEN_KEY)
  // Sin poder recordar que ya salió, saldría en cada página: mejor ninguna.
  return last === undefined || last === id
}

function remember(id: string) {
  // Con el almacenamiento lleno sale otra vez en la página siguiente.
  writeText(localStore(), BOARD_SEEN_KEY, id)
}

export function ReplyNotice({ reply }: { reply: MeReply }) {
  const [state, setState] = useState<'waiting' | 'shown' | 'gone'>('waiting')
  const [held, setHeld] = useState(false)
  const root = useRef<HTMLElement>(null)

  // Sincroniza con el navegador: lo que ya se avisó, y si algo tapa la página ahora. Tapado no se
  // podría pulsar: queda para la siguiente.
  useEffect(() => {
    if (seen(reply.id) || document.querySelector('dialog:modal')) return
    remember(reply.id)
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setState('shown')
  }, [reply.id])

  // Sincroniza con el reloj: se va solo, salvo mientras se mira o se recorre con el teclado.
  useEffect(() => {
    if (state !== 'shown' || held) return
    const timer = setTimeout(() => setState('gone'), SHOWN_MS)
    return () => clearTimeout(timer)
  }, [state, held])

  return createPortal(
    <section
      ref={root}
      className="tb-ping"
      aria-label={s.label}
      data-visible={state === 'shown' ? '' : undefined}
      onPointerEnter={() => setHeld(true)}
      onPointerLeave={() => setHeld(root.current?.contains(document.activeElement) ?? false)}
      onFocus={() => setHeld(true)}
      onBlur={(event) => setHeld(event.currentTarget.contains(event.relatedTarget))}
    >
      {reply.head && (
        <span className="tb-face tb-face--md">
          <StaticImg src={reply.head} width={64} height={64} />
        </span>
      )}
      <div>
        {/* La región ya está cuando llega el texto: así un lector de pantalla lo dice. */}
        <div role="status">
          {state !== 'waiting' && (
            <>
              <p>
                <b>{s.replied(reply.name)}</b>
                <span>{reply.target}</span>
              </p>
              <p className="tb-ping__d">{reply.body}</p>
            </>
          )}
        </div>
        <div className="tb-ping__a">
          <a
            className="tb-btn"
            data-tone="primary"
            href={boardHref({ mine: true, post: reply.post })}
            onClick={forgetWay}
          >
            {s.open}
          </a>
          <button
            type="button"
            className="tb-btn"
            data-tone="ghost"
            onClick={() => {
              setState('gone')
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

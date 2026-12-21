'use client'

import { useEffect, useRef, useState } from 'react'

import { LIVE_API_PATH, type LiveState, parseLiveResponse } from '@/lib/site/live'

import { NEW_TAB, NewTabNote } from './NewTab'

const OFFLINE: LiveState = { live: false }
/** Cuánto antes de llegar al pie se pregunta: que la tarjeta ya esté al día cuando se vea. */
const NEAR = '600px 0px'

/**
 * La tarjeta de Torre del pie (DESIGN.md, Layout: Footer). El servidor la pinta como siempre,
 * con dónde emite («Ajustes del sitio»): el pie va en todas las páginas y estas se guardan un día.
 * Cuando el pie se acerca a la pantalla pregunta una vez a /api/directo; en directo, la tarjeta
 * entera lleva a su Twitch con el título del directo. Un error deja la tarjeta como estaba.
 * Los textos llegan del pie (servidor): la isla no carga strings.ts en cada página.
 */
export function FooterLive({
  title,
  text,
  twitchUrl,
  liveTitle,
  liveWatch,
}: {
  title: string
  text: string
  twitchUrl: string
  /** «Torre está en directo». */
  liveTitle: string
  /** Lo que dice sin título del directo. */
  liveWatch: string
}) {
  const ref = useRef<HTMLDivElement>(null)
  const [live, setLive] = useState<LiveState>(OFFLINE)

  // Sincroniza con /api/directo: el directo no está en la página guardada.
  useEffect(() => {
    const card = ref.current
    if (!card || typeof IntersectionObserver === 'undefined') return
    const controller = new AbortController()
    const observer = new IntersectionObserver(
      (entries) => {
        if (!entries.some((entry) => entry.isIntersecting)) return
        observer.disconnect()
        fetch(LIVE_API_PATH, { signal: controller.signal, headers: { accept: 'application/json' } })
          .then((res) => (res.ok ? res.json() : null))
          .then((body: unknown) => setLive(parseLiveResponse(body)))
          .catch(() => {})
      },
      { rootMargin: NEAR },
    )
    observer.observe(card)
    return () => {
      observer.disconnect()
      controller.abort()
    }
  }, [])

  if (!live.live) {
    return (
      <div ref={ref} className="live-card">
        <span className="live-card__dot" aria-hidden="true" />
        <p>
          <span className="live-card__t">{title}</span>
          <span className="live-card__d">{text}</span>
        </p>
      </div>
    )
  }
  return (
    <div ref={ref} className="live-card live-card--on">
      <span className="live-card__dot" aria-hidden="true" />
      <p>
        <a className="live-card__t" href={twitchUrl} {...NEW_TAB}>
          {liveTitle}
          <NewTabNote />
        </a>
        <span className="live-card__d">{live.title ? `«${live.title}»` : liveWatch}</span>
      </p>
    </div>
  )
}

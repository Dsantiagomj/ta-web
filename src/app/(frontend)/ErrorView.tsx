import { useEffect, useRef, useSyncExternalStore } from 'react'

import { buttonClass } from '@/components/ui/Button'
import { hasOfflineGuides } from '@/lib/offline/device'

import { errorStrings as s } from './strings'

/** Avisa cuando el navegador gana o pierde la red. */
function subscribe(onChange: () => void) {
  window.addEventListener('online', onChange)
  window.addEventListener('offline', onChange)
  return () => {
    window.removeEventListener('online', onChange)
    window.removeEventListener('offline', onChange)
  }
}

/** Con red, sin ella o sin ella y con guías guardadas en este navegador. */
const network = () => (navigator.onLine ? 'online' : hasOfflineGuides() ? 'saved' : 'offline')
// En el servidor no se sabe: la frase de siempre.
const networkOnServer = () => 'online' as const

/**
 * Lo que enseña error.tsx, como la 404: el título de página, una frase y sus botones. Sin
 * dependencias más allá de las clases del botón y de lo guardado sin conexión: error.tsx es una
 * isla de cliente que Next carga en cada página, así que pesa lo mínimo.
 *
 * El foco va al título al montarse, para que el lector de pantalla anuncie el error (SA-22). Sin
 * red lo dice y no ofrece la portada, que no abriría; a quien tiene guías guardadas en este
 * navegador le ofrece esas, que el service worker sirve sin conexión (public/sw.js).
 */
export function ErrorView({ reset }: { reset: () => void }) {
  const title = useRef<HTMLHeadingElement>(null)
  const state = useSyncExternalStore(subscribe, network, networkOnServer)
  const lead = { online: s.lead, offline: s.offlineLead, saved: s.offlineSavedLead }[state]
  // Sincroniza con el foco del DOM: el lector de pantalla anuncia el error al enfocar el título.
  useEffect(() => title.current?.focus(), [])

  return (
    <main id="contenido" className="flex flex-col gap-4 px-(--frame-pad) py-16">
      <h1 ref={title} tabIndex={-1} className="font-title text-4xl text-ink uppercase outline-none">
        {state === 'online' ? s.title : s.offlineTitle}
      </h1>
      <p className="max-w-[60ch] text-lg text-ink-2">{lead}</p>
      <p className="flex flex-wrap gap-3">
        <button type="button" data-variant="primary" className={buttonClass({})} onClick={reset}>
          {s.retry}
        </button>
        {/* Enlaces normales: la página se carga entera, con la transición entre páginas. */}
        {state === 'saved' && (
          // eslint-disable-next-line @next/next/no-html-link-for-pages -- carga entera a propósito (DESIGN.md, Motion)
          <a
            data-variant="secondary"
            className={buttonClass({ variant: 'secondary' })}
            href="/guardadas"
          >
            {s.saved}
          </a>
        )}
        {state === 'online' && (
          // eslint-disable-next-line @next/next/no-html-link-for-pages -- carga entera a propósito (DESIGN.md, Motion)
          <a data-variant="secondary" className={buttonClass({ variant: 'secondary' })} href="/">
            {s.home}
          </a>
        )}
      </p>
    </main>
  )
}

import { useEffect, useRef, useSyncExternalStore } from 'react'

import { buttonClass } from '@/components/ui/Button'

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

const offlineNow = () => !navigator.onLine
// En el servidor no se sabe: la frase de siempre.
const offlineOnServer = () => false

/**
 * Lo que enseña error.tsx, como la 404: el título de página, una frase y dos botones. Sin
 * dependencias más allá de las clases del botón: error.tsx es una isla de cliente que Next carga
 * en cada página, así que pesa lo mínimo.
 *
 * El foco va al título al montarse, para que el lector de pantalla anuncie el error (SA-22). Sin
 * red lo dice, y en lugar de la portada ofrece las guías guardadas, que el service worker sirve
 * sin conexión (public/sw.js).
 */
export function ErrorView({ reset }: { reset: () => void }) {
  const title = useRef<HTMLHeadingElement>(null)
  const offline = useSyncExternalStore(subscribe, offlineNow, offlineOnServer)
  useEffect(() => title.current?.focus(), [])

  return (
    <main id="contenido" className="flex flex-col gap-4 px-(--frame-pad) py-16">
      <h1 ref={title} tabIndex={-1} className="font-title text-4xl text-ink uppercase outline-none">
        {offline ? s.offlineTitle : s.title}
      </h1>
      <p className="max-w-[60ch] text-lg text-ink-2">{offline ? s.offlineLead : s.lead}</p>
      <p className="flex flex-wrap gap-3">
        <button type="button" data-variant="primary" className={buttonClass({})} onClick={reset}>
          {s.retry}
        </button>
        {/* Enlaces normales: la página se carga entera, con la transición entre páginas. */}
        {offline ? (
          // eslint-disable-next-line @next/next/no-html-link-for-pages -- carga entera a propósito (DESIGN.md, Motion)
          <a
            data-variant="secondary"
            className={buttonClass({ variant: 'secondary' })}
            href="/guardadas"
          >
            {s.saved}
          </a>
        ) : (
          // eslint-disable-next-line @next/next/no-html-link-for-pages -- carga entera a propósito (DESIGN.md, Motion)
          <a data-variant="secondary" className={buttonClass({ variant: 'secondary' })} href="/">
            {s.home}
          </a>
        )}
      </p>
    </main>
  )
}

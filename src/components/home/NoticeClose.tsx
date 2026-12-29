'use client'

import { type ReactNode, useEffect, useRef } from 'react'

// La clave y el icono llegan del servidor: así ni keys.ts ni los iconos viajan con la isla (la
// portada va justa de JavaScript, AGENTS.md, Next rules).
import { localStore, writeText } from '@/lib/browser-storage/storage'

/** Lo que dura la salida del bocadillo (base.css, .ask-news.is-closing). */
const CLOSE_MS = 260

/**
 * La X del aviso de Torre: lo pliega y recuerda en este navegador que se cerró (el script del
 * <head> lo esconde en las visitas siguientes). Al montarse, lo esconde si ya terminó: la
 * portada guardada puede ser de antes de su fecha de fin.
 */
export function NoticeClose({
  id,
  storageKey,
  endsAt,
  label,
  children,
}: {
  id: string
  /** Dónde se guarda que se cerró: NOTICE_CLOSED_KEY. */
  storageKey: string
  endsAt: string | null
  label: string
  /** El icono de la X. */
  children: ReactNode
}) {
  const button = useRef<HTMLButtonElement>(null)

  // Sincroniza con el reloj y el DOM que pintó el servidor: la portada puede ser de antes de «Hasta».
  useEffect(() => {
    if (endsAt && Date.now() >= Date.parse(endsAt)) {
      button.current?.closest<HTMLElement>('.ask-news')?.setAttribute('hidden', '')
    }
  }, [endsAt])

  function close() {
    // Sin localStorage se cierra igual; en la próxima visita vuelve a salir.
    writeText(localStore(), storageKey, id)
    const hide = () => document.documentElement.setAttribute('data-notice-closed', id)
    const bubble = button.current?.closest<HTMLElement>('.ask-news')
    if (!bubble || matchMedia('(prefers-reduced-motion: reduce)').matches) return hide()
    bubble.classList.add('is-closing')
    window.setTimeout(hide, CLOSE_MS)
  }

  return (
    <button ref={button} type="button" className="notice__x" aria-label={label} onClick={close}>
      {children}
    </button>
  )
}

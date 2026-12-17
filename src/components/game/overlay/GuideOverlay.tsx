'use client'

import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'

import './overlay.css'
import { copyLook, dressWindow, openOverlayWindow, type OpenedOverlay } from './open-window'
import { OverlayWindow } from './OverlayWindow'
import { readGuide, savedStep, saveStep, type OverlayGuide } from './read-guide'
import { overlayStrings as s } from './strings'

type Opened = OpenedOverlay & { guide: OverlayGuide }

function PipIcon() {
  return (
    <svg viewBox="0 0 20 20" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.6">
      <rect x="2" y="3.5" width="16" height="13" rx="2" />
      <rect x="10" y="9.5" width="6" height="5" rx="1" fill="currentColor" stroke="none" />
    </svg>
  )
}

/**
 * «Encima del juego» (PREM-5, DESIGN.md, Game overlay): el botón bajo el selector de vista de
 * /compacto y la ventana pequeña que abre con la guía, un paso a la vez. Solo en /compacto, que
 * ya pide Premium: sin él se ve el candado y este botón no existe. Solo en el ordenador (CSS):
 * el juego corre ahí. El paso se guarda por guía y se marca en la página.
 */
export function GuideOverlay({ slug, title }: { slug: string; title: string }) {
  const [opened, setOpened] = useState<Opened | null>(null)
  const [step, setStep] = useState(0)
  const [blocked, setBlocked] = useState(false)
  // La ventana abierta, para cerrarla al salir de la página (el efecto de desmontaje no ve el
  // estado): se pone al abrirla y se quita al cerrarla.
  const openedRef = useRef<Opened | null>(null)

  async function open() {
    if (opened && !opened.win.closed) {
      opened.win.focus()
      return
    }
    const guide = readGuide(document)
    const result = await openOverlayWindow(window)
    if (!result) {
      setBlocked(true)
      return
    }
    setBlocked(false)
    dressWindow(document, result.win.document, s.windowTitle(title))
    setStep(savedStep(() => localStorage, slug, guide.steps.length))
    openedRef.current = { ...result, guide }
    setOpened(openedRef.current)
  }

  function go(next: number) {
    if (!opened || next < 0 || next >= opened.guide.steps.length) return
    setStep(next)
    saveStep(() => localStorage, slug, next)
  }

  // Cerrar la ventana (o que el navegador la cierre) apaga el botón y quita la marca. El tema
  // y el modo de la página la siguen mientras está abierta.
  useEffect(() => {
    if (!opened) return
    const { win, kind } = opened
    const closed = () => {
      openedRef.current = null
      setOpened(null)
    }
    win.addEventListener('pagehide', closed)
    // Una ventana aparte no siempre avisa al cerrarse: se mira cada medio segundo.
    const poll = kind === 'popup' ? setInterval(() => win.closed && closed(), 500) : undefined
    const look = new MutationObserver(() => copyLook(document, win.document))
    look.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['class', 'data-theme', 'data-mode', 'style'],
    })
    return () => {
      win.removeEventListener('pagehide', closed)
      clearInterval(poll)
      look.disconnect()
    }
  }, [opened])

  // Salir de la página (a otra guía, por ejemplo) cierra la ventana: ya no tendría su guía.
  useEffect(() => () => openedRef.current?.win.close(), [])

  // El paso de la ventana, marcado en la página («En la ventana»).
  useEffect(() => {
    document.querySelectorAll<HTMLElement>('.qstep').forEach((row, index) => {
      if (opened && index === step) {
        row.dataset.overlayHere = s.here
        row.setAttribute('aria-current', 'step')
      } else {
        delete row.dataset.overlayHere
        row.removeAttribute('aria-current')
      }
    })
  }, [opened, step])

  return (
    <>
      <button
        type="button"
        className="enc-open"
        data-open={opened ? '' : undefined}
        aria-label={opened ? s.focus : s.openLabel}
        onClick={() => void open()}
      >
        <PipIcon />
        {s.open}
      </button>
      {blocked && (
        <p role="status" className="enc-blocked">
          {s.blocked}
        </p>
      )}
      {opened &&
        createPortal(
          <OverlayWindow
            win={opened.win}
            kind={opened.kind}
            title={title}
            guide={opened.guide}
            step={step}
            onGo={go}
          />,
          opened.win.document.body,
        )}
    </>
  )
}

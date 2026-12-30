'use client'

import { useEffect, useRef, useState } from 'react'

import { showToast } from '@/components/ui/toast'
import type { OnDemand } from '@/lib/site/on-demand'

import { overlaySettings, onSettingsChange } from './settings'
import { copyLook, dressWindow, openOverlayWindow, type OpenedOverlay } from './open-window'
import { overlayButtonStrings as s } from './button-strings'

/** La página viste la ventana; el modo escogido en sus ajustes manda sobre el de la página. */
function wearLook(win: Window) {
  copyLook(document, win.document)
  const { mode } = overlaySettings()
  if (mode === 'page') return
  win.document.documentElement.dataset.mode = mode
  win.document.documentElement.style.colorScheme = mode
}

/**
 * La ventana de «Encima del juego» desde la página (DESIGN.md, Game overlay): abrirla vestida
 * como la página, o traerla delante si ya está abierta; avisar si el navegador la bloquea; y
 * olvidarla cuando se cierra. El tema de la página la sigue mientras está abierta, y su modo
 * también salvo que los ajustes escojan otro; salir de la página la cierra: ya no tendría lo que enseña.
 *
 * `part` es lo de dentro de la ventana, que baja aparte: casi nadie la abre en cada visita.
 */
export function useOverlayWindow<T extends object>(title: string, part: OnDemand<T>) {
  const [opened, setOpened] = useState<OpenedOverlay | null>(null)
  const [blocked, setBlocked] = useState(false)
  const [inside, setInside] = useState<T | null>(null)
  // La ventana abierta, para cerrarla al salir de la página (el efecto de desmontaje no ve el
  // estado): se pone al abrirla y se quita al cerrarla.
  const openedRef = useRef<OpenedOverlay | null>(null)

  /** Lo de dentro de la ventana recién abierta, o null si ya estaba abierta (pasa delante) o falló. */
  async function open(): Promise<T | null> {
    if (opened && !opened.win.closed) {
      opened.win.focus()
      return null
    }
    const result = await openOverlayWindow(window)
    if (!result) {
      setBlocked(true)
      return null
    }
    setBlocked(false)
    dressWindow(document, result.win.document, s.windowTitle(title))
    wearLook(result.win)
    openedRef.current = result
    setOpened(result)
    // La ventana se abre ya, con el gesto del clic: esperar antes a la red podía bloquearla.
    try {
      const loaded = part.now ?? (await part.load())
      setInside(loaded)
      return loaded
    } catch {
      openedRef.current = null
      setOpened(null)
      result.win.close()
      showToast(s.failed)
      return null
    }
  }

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
    const look = new MutationObserver(() => wearLook(win))
    look.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['class', 'data-theme', 'data-mode', 'style'],
    })
    const stopSettings = onSettingsChange(() => wearLook(win))
    return () => {
      win.removeEventListener('pagehide', closed)
      stopSettings()
      clearInterval(poll)
      look.disconnect()
    }
  }, [opened])

  useEffect(() => () => openedRef.current?.win.close(), [])

  return { opened, inside, blocked, open }
}

function PipIcon() {
  return (
    <svg viewBox="0 0 20 20" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.6">
      <rect x="2" y="3.5" width="16" height="13" rx="2" />
      <rect x="10" y="9.5" width="6" height="5" rx="1" fill="currentColor" stroke="none" />
    </svg>
  )
}

/** El botón «Encima del juego» de la página y, si el navegador bloqueó la ventana, el aviso. */
export function OpenButton({
  open,
  blocked,
  label,
  onNear,
  onOpen,
}: {
  open: boolean
  blocked: boolean
  label: string
  /** Al acercarse al botón, para bajar ya lo de dentro. */
  onNear: () => void
  onOpen: () => void
}) {
  return (
    <>
      <button
        type="button"
        className="enc-open"
        data-open={open ? '' : undefined}
        aria-label={open ? s.focus : label}
        onPointerEnter={onNear}
        onFocus={onNear}
        onClick={onOpen}
      >
        <PipIcon />
        {s.open}
      </button>
      {blocked && (
        <p role="status" className="enc-blocked">
          {s.blocked}
        </p>
      )}
    </>
  )
}

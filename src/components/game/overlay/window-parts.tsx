'use client'

import { useEffect, useRef, useState, type MouseEvent } from 'react'

import { OVERLAY_SIZE_KEY } from '@/lib/browser-storage/keys'
import { localStore, readText, writeText } from '@/lib/browser-storage/storage'

import type { OverlayShot, OverlayStep } from './read-guide'
import { openShotWindow } from './shot-window'
import { overlayStrings as s } from './strings'

// Lo que comparten las dos ventanas de «Encima del juego» (DESIGN.md, Game overlay): la de la
// guía (OverlayWindow) y la de la checklist (ChecklistWindow).

const SIZES = 3
const TOAST_MS = 1600

export function Chevron({ dir }: { dir: 'down' | 'prev' | 'next' }) {
  const d = { down: 'M4 6l4 4 4-4', prev: 'M10 3.5 5.5 8l4.5 4.5', next: 'M6 3.5 10.5 8 6 12.5' }[
    dir
  ]
  return (
    <svg viewBox="0 0 16 16" aria-hidden="true">
      <path
        d={d}
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}

/** Abre una captura grande: su URL y la proporción de la miniatura, si ya cargó. */
export type OnBig = (src: string, ratio?: number) => void

/** Las capturas de un paso, plegadas tras «Ver capturas». Una se abre grande en su ventana. */
export function StepShots({ shots, onBig }: { shots: OverlayShot[]; onBig: OnBig }) {
  const [open, setOpen] = useState(false)
  if (shots.length === 0) return null
  return (
    <>
      <button
        type="button"
        className="ov__shots-btn"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
      >
        <Chevron dir="down" />
        <span>{open ? s.shotsClose : s.shotsOpen}</span>
        <b>{shots.length}</b>
      </button>
      {open && (
        <div className="ov__shots">
          {shots.map((shot) => (
            <button
              key={shot.full}
              type="button"
              aria-label={s.bigShot}
              onClick={(event) => {
                const thumb = event.currentTarget.querySelector('img')
                onBig(
                  shot.full,
                  thumb?.naturalWidth ? thumb.naturalWidth / thumb.naturalHeight : undefined,
                )
              }}
            >
              {/* eslint-disable-next-line @next/next/no-img-element -- la URL ya optimizada que la página usó */}
              <img src={shot.thumb} alt="" loading="lazy" />
            </button>
          ))}
        </div>
      )}
    </>
  )
}

/** El texto de un paso de una guía, tal como lo pintó la web (read-guide.ts), y sus capturas. */
export function StepText({ step, onBig }: { step: OverlayStep; onBig: OnBig }) {
  return (
    <>
      <div className="ov__text prose-guide" dangerouslySetInnerHTML={{ __html: step.html }} />
      <StepShots shots={step.shots} onBig={onBig} />
    </>
  )
}

/** Con la ventana delante, las flechas ← y → (fuera de un campo de texto) llaman a `onArrow`. */
export function useArrowKeys(win: Window, onArrow: (delta: 1 | -1) => void) {
  // El teclado de la ventana: las flechas cambian de paso.
  useEffect(() => {
    const doc = win.document
    const onKey = (event: KeyboardEvent) => {
      const target = event.target as Element | null
      if (target?.closest?.('input, textarea, select')) return
      if (event.key !== 'ArrowRight' && event.key !== 'ArrowLeft') return
      event.preventDefault()
      onArrow(event.key === 'ArrowRight' ? 1 : -1)
    }
    doc.addEventListener('keydown', onKey)
    return () => doc.removeEventListener('keydown', onKey)
  })
}

/**
 * Lo que hace igual cualquier ventana: el tamaño del texto (guardado), el aviso de abajo, la
 * captura grande, copiar lo que lleva `data-copy` con el portapapeles de la ventana y abrir los
 * enlaces en otra pestaña. La captura grande se abre en su propia ventana, al lado
 * (shot-window.ts); si el navegador no deja, se ve dentro de esta. Con la ventana delante,
 * Escape cierra la captura grande y Enter o Espacio copian.
 */
export function useWindowTools(win: Window, title: string) {
  const [size, setSize] = useState(() => {
    // Sin almacenamiento: el tamaño de siempre.
    const n = Number(readText(localStore(win), OVERLAY_SIZE_KEY))
    return Number.isInteger(n) && n >= 1 && n <= SIZES ? n : 2
  })
  const [big, setBig] = useState<string | null>(null)
  const [toast, setToast] = useState('')
  // La ventana de la captura grande, para cerrarla con Escape aquí o al cerrar esta.
  const shot = useRef<Window | null>(null)

  // Dentro del clic: sin gesto el navegador no deja abrir la ventana.
  const showBig: OnBig = (src, ratio) => {
    const opened = openShotWindow(win, src, ratio ?? Number.NaN, title)
    if (opened) {
      shot.current = opened
      setBig(null)
    } else {
      setBig(src)
    }
  }
  const closeBig = () => {
    closeWindow(shot.current)
    shot.current = null
    setBig(null)
  }

  // La ventana de la captura: se cierra al cerrar esta o al salir de la página. Una navegación
  // completa o cerrar la pestaña no desmontan React; Picture-in-Picture la cierra el navegador
  // pero la de la captura quedaría huérfana, así que también con pagehide de la página.
  useEffect(() => {
    const close = () => closeWindow(shot.current)
    window.addEventListener('pagehide', close)
    return () => {
      window.removeEventListener('pagehide', close)
      close()
    }
  }, [])

  async function copy(node: HTMLElement) {
    const text = node.dataset.copy ?? ''
    try {
      // El portapapeles de la ventana: es el documento que tiene el foco al hacer clic.
      await win.navigator.clipboard.writeText(text)
      setToast(s.copied(text))
    } catch {
      setToast(s.copyFailed(text))
    }
  }

  // El teclado de la ventana: Escape cierra la captura grande y Enter o Espacio copian.
  useEffect(() => {
    const doc = win.document
    const onKey = (event: KeyboardEvent) => {
      const target = event.target as Element | null
      if (target?.closest?.('input, textarea, select')) return
      if (event.key === 'Escape') {
        closeBig()
        return
      }
      if ((event.key === 'Enter' || event.key === ' ') && target?.closest?.('[data-copy]')) {
        event.preventDefault()
        void copy(target.closest<HTMLElement>('[data-copy]')!)
      }
    }
    doc.addEventListener('keydown', onKey)
    return () => doc.removeEventListener('keydown', onKey)
  })

  // El temporizador que quita el aviso.
  useEffect(() => {
    if (!toast) return
    const timer = setTimeout(() => setToast(''), TOAST_MS)
    return () => clearTimeout(timer)
  }, [toast])

  function onClick(event: MouseEvent<HTMLElement>) {
    const target = event.target as Element
    const copyNode = target.closest<HTMLElement>('[data-copy]')
    if (copyNode) {
      event.preventDefault()
      void copy(copyNode)
      return
    }
    // Un enlace se abre en otra pestaña del navegador: la página sigue debajo y la ventana,
    // pequeña, no navega.
    const link = target.closest<HTMLAnchorElement>('a[href]')
    if (link) {
      event.preventDefault()
      window.open(link.href, '_blank', 'noopener')
    }
  }

  const changeSize = () => {
    const next = (size % SIZES) + 1
    setSize(next)
    // Sin almacenamiento: el tamaño dura lo que la ventana.
    writeText(localStore(win), OVERLAY_SIZE_KEY, String(next))
  }

  return { size, changeSize, big, showBig, closeBig, toast, say: setToast, onClick }
}

/** Cierra una ventana si sigue abierta. */
function closeWindow(win: Window | null) {
  try {
    if (win && !win.closed) win.close()
  } catch {
    // Ya cerrada.
  }
}

/** El aviso de abajo y, si no pudo abrirse en su ventana, la captura grande, encima de todo. */
export function WindowLayers({
  toast,
  big,
  onCloseBig,
}: {
  toast: string
  big: string | null
  onCloseBig: () => void
}) {
  return (
    <>
      <p className="ov__toast" role="status" data-on={toast ? '' : undefined}>
        {toast}
      </p>
      {big && (
        <button type="button" className="ov__big" aria-label={s.closeBig} onClick={onCloseBig}>
          {/* eslint-disable-next-line @next/next/no-img-element -- la captura entera, como en el visor de la página */}
          <img src={big} alt="" />
        </button>
      )}
    </>
  )
}

'use client'

import { useEffect, useState, type MouseEvent } from 'react'

import type { OverlayShot, OverlayStep } from './read-guide'
import { overlayStrings as s } from './strings'

// Lo que comparten las dos ventanas de «Encima del juego» (DESIGN.md, Game overlay): la de la
// guía (OverlayWindow) y la de la checklist (ChecklistWindow).

const SIZE_KEY = 'ta-encima:tamano'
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

/** Las capturas de un paso, plegadas tras «Ver capturas». Una se ve grande dentro de la ventana. */
export function StepShots({
  shots,
  onBig,
}: {
  shots: OverlayShot[]
  onBig: (src: string) => void
}) {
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
              onClick={() => onBig(shot.full)}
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
export function StepText({ step, onBig }: { step: OverlayStep; onBig: (src: string) => void }) {
  return (
    <>
      <div className="ov__text prose-guide" dangerouslySetInnerHTML={{ __html: step.html }} />
      <StepShots shots={step.shots} onBig={onBig} />
    </>
  )
}

/** Con la ventana delante, las flechas ← y → (fuera de un campo de texto) llaman a `onArrow`. */
export function useArrowKeys(win: Window, onArrow: (delta: 1 | -1) => void) {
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
 * enlaces en otra pestaña. Con la ventana delante, Escape cierra la captura grande y Enter o
 * Espacio copian.
 */
export function useWindowTools(win: Window) {
  const [size, setSize] = useState(() => {
    let n = 0
    try {
      n = Number(win.localStorage.getItem(SIZE_KEY))
    } catch {
      // Sin almacenamiento: el tamaño de siempre.
    }
    return Number.isInteger(n) && n >= 1 && n <= SIZES ? n : 2
  })
  const [big, setBig] = useState<string | null>(null)
  const [toast, setToast] = useState('')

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

  useEffect(() => {
    const doc = win.document
    const onKey = (event: KeyboardEvent) => {
      const target = event.target as Element | null
      if (target?.closest?.('input, textarea, select')) return
      if (event.key === 'Escape') {
        setBig(null)
      } else if ((event.key === 'Enter' || event.key === ' ') && target?.closest?.('[data-copy]')) {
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
    try {
      win.localStorage.setItem(SIZE_KEY, String(next))
    } catch {
      // Sin almacenamiento: el tamaño dura lo que la ventana.
    }
  }

  return { size, changeSize, big, setBig, toast, say: setToast, onClick }
}

/** El aviso de abajo y la captura grande, encima de todo lo de la ventana. */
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

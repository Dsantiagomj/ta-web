'use client'

import { useCallback, useEffect, useRef, useState, type MouseEvent, type ReactNode } from 'react'

import { copyText } from '@/components/ui/copy-text'
import { prepareToast, showToast } from '@/components/ui/toast'

import type { OverlayShot, OverlayStep } from './read-guide'
import { GearIcon, SettingsPanel } from './SettingsPanel'
import { useOverlaySettings } from './settings'
import { openShotWindow } from './shot-window'
import { overlaySettingsStrings, overlayStrings as s } from './strings'

// Lo que comparten las dos ventanas de «Encima del juego» (DESIGN.md, Game overlay): la de la
// guía (OverlayWindow) y la de la checklist (ChecklistWindow).

/** Lo que tarda en irse el panel de ajustes: `--duration-exit`. */
const LEAVE_MS = 150

export function Chevron({ dir, className }: { dir: 'down' | 'prev' | 'next'; className?: string }) {
  const d = { down: 'M4 6l4 4 4-4', prev: 'M10 3.5 5.5 8l4.5 4.5', next: 'M6 3.5 10.5 8 6 12.5' }[
    dir
  ]
  return (
    <svg viewBox="0 0 16 16" aria-hidden="true" className={className}>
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

/** La lupa de los buscadores de las ventanas. */
export function SearchIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor">
      <g strokeWidth="2.2" strokeLinecap="round">
        <circle cx="10.5" cy="10.5" r="6.5" />
        <path d="M15.5 15.5L20.5 20.5" />
      </g>
    </svg>
  )
}

export function CloseIcon() {
  return (
    <svg viewBox="0 0 16 16" aria-hidden="true">
      <path d="M4 4l8 8M12 4l-8 8" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
    </svg>
  )
}

/** Abre una captura grande: su URL y la proporción de la miniatura, si ya cargó. */
export type OnBig = (src: string, ratio?: number) => void

/** Las capturas de un paso, plegadas tras «Ver capturas». Una se abre grande en su ventana. */
export function StepShots({ shots, onBig }: { shots: OverlayShot[]; onBig: OnBig }) {
  const { shots: setting } = useOverlaySettings()
  // Lo que se abrió u ocultó a mano en este paso vale hasta que cambia el ajuste.
  const [own, setOwn] = useState<{ setting: string; open: boolean } | null>(null)
  const open = own?.setting === setting ? own.open : setting !== 'hidden'
  if (shots.length === 0) return null
  return (
    <>
      <button
        type="button"
        className="ov__shots-btn"
        aria-expanded={open}
        onClick={() => setOwn({ setting, open: !open })}
      >
        <Chevron dir="down" />
        <span>{open ? s.shotsClose : s.shotsOpen}</span>
        <b>{shots.length}</b>
      </button>
      {open && (
        <div className="ov__shots" data-wide={setting === 'wide' ? '' : undefined}>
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
              <img src={shot.thumb} width={shot.width} height={shot.height} alt="" loading="lazy" />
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
export function useArrowKeys(win: Window, off: boolean, onArrow: (delta: 1 | -1) => void) {
  // El teclado de la ventana: las flechas cambian de paso.
  useEffect(() => {
    const doc = win.document
    const onKey = (event: KeyboardEvent) => {
      const target = event.target as Element | null
      if (target?.closest?.('input, textarea, select')) return
      if (off) return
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
  const { size } = useOverlaySettings()
  const [big, setBig] = useState<string | null>(null)
  const say = (text: string) => void showToast(text, { doc: win.document })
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
    // El portapapeles de la ventana: es el documento que tiene el foco al hacer clic.
    await copyText(text, { copied: s.copied(text), failed: s.copyFailed(text), win })
  }

  // Deja la región del aviso en el documento de la ventana.
  useEffect(() => prepareToast(win.document), [win])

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

  return { size, big, showBig, closeBig, say, onClick }
}

/**
 * El engranaje y su panel. Mientras está abierto (`isOpen`), la ventana pone `inert` en lo de debajo:
 * lo que el panel tapa no se marca con el teclado. Deja de estarlo en cuanto el panel empieza a irse,
 * para que el foco pueda volver al engranaje.
 */
export function useSettingsPanel(win: Window, checklist = false, souls?: ReactNode) {
  const [state, setState] = useState<'closed' | 'open' | 'leaving'>('closed')
  const gear = useRef<HTMLButtonElement>(null)
  const isOpen = state === 'open'
  const close = useCallback(() => setState((now) => (now === 'open' ? 'leaving' : now)), [])
  // La salida animada, y el foco de vuelta al engranaje.
  useEffect(() => {
    if (state !== 'leaving') return
    gear.current?.focus()
    const timer = setTimeout(() => setState('closed'), LEAVE_MS)
    return () => clearTimeout(timer)
  }, [state])
  return {
    isOpen,
    button: (
      <button
        type="button"
        className="ov__tool"
        aria-label={overlaySettingsStrings.open}
        aria-haspopup="dialog"
        aria-expanded={isOpen}
        ref={gear}
        onClick={() => setState('open')}
      >
        <GearIcon />
      </button>
    ),
    panel: state !== 'closed' && (
      <SettingsPanel
        win={win}
        checklist={checklist}
        souls={souls}
        leaving={!isOpen}
        onClose={close}
      />
    ),
  }
}

/** Cierra una ventana si sigue abierta. */
function closeWindow(win: Window | null) {
  try {
    if (win && !win.closed) win.close()
  } catch {
    // Ya cerrada.
  }
}

/** La captura grande, si no pudo abrirse en su ventana, encima de todo. */
export function WindowLayers({ big, onCloseBig }: { big: string | null; onCloseBig: () => void }) {
  return (
    big && (
      <button type="button" className="ov__big" aria-label={s.closeBig} onClick={onCloseBig}>
        {/* eslint-disable-next-line @next/next/no-img-element -- la captura entera, como en el visor de la página */}
        <img src={big} alt="" />
      </button>
    )
  )
}

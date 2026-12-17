'use client'

import { useEffect, useRef, useState, type CSSProperties, type MouseEvent } from 'react'

import type { OverlayKind } from './open-window'
import type { OverlayGuide, OverlayStep } from './read-guide'
import { overlayStrings as s } from './strings'

const SIZE_KEY = 'ta-encima:tamano'
const SIZES = 3
const TOAST_MS = 1600

function Chevron({ dir }: { dir: 'down' | 'prev' | 'next' }) {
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

/** Un paso: su texto y, plegadas, sus capturas. Va con key del paso: al cambiar, empieza cerrado. */
function Step({
  step,
  back,
  onBig,
}: {
  step: OverlayStep
  back: boolean
  onBig: (src: string) => void
}) {
  const [open, setOpen] = useState(false)
  // La dirección de la entrada se fija al montar: otro render no repite la animación.
  const [fromBack] = useState(back)
  return (
    <section className="ov__step" data-back={fromBack ? '' : undefined}>
      {/* El HTML es el de la propia página (read-guide.ts), ya pintado por el servidor. */}
      <div className="ov__text prose-guide" dangerouslySetInnerHTML={{ __html: step.html }} />
      {step.shots.length > 0 && (
        <>
          <button
            type="button"
            className="ov__shots-btn"
            aria-expanded={open}
            onClick={() => setOpen(!open)}
          >
            <Chevron dir="down" />
            <span>{open ? s.shotsClose : s.shotsOpen}</span>
            <b>{step.shots.length}</b>
          </button>
          {open && (
            <div className="ov__shots">
              {step.shots.map((shot) => (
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
      )}
    </section>
  )
}

/**
 * La guía dentro de la ventana (DESIGN.md, Game overlay): un paso a la vez (L124, opción A),
 * con «Anterior» y «Siguiente» y las flechas del teclado. Arriba el título, el paso y una barra
 * de progreso; Necesitarás plegado. Las coordenadas y los objetos se copian como en la página.
 * Vive en la ventana (createPortal) pero el paso lo lleva GuideOverlay, en la página.
 */
export function OverlayWindow({
  win,
  kind,
  title,
  guide,
  step,
  onGo,
}: {
  win: Window
  kind: OverlayKind
  title: string
  guide: OverlayGuide
  step: number
  onGo: (step: number) => void
}) {
  const total = guide.steps.length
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
  const last = useRef(step)
  const back = step < last.current
  const stepsRef = useRef<HTMLDivElement>(null)

  // El DOM de la ventana: un paso nuevo empieza arriba de su scroll.
  useEffect(() => {
    last.current = step
    stepsRef.current?.scrollTo?.({ top: 0 })
  }, [step])

  // Con la ventana delante, las flechas cambian de paso y Escape cierra la captura grande.
  useEffect(() => {
    const doc = win.document
    const onKey = (event: KeyboardEvent) => {
      const target = event.target as Element | null
      if (target?.closest?.('input, textarea, select')) return
      if (event.key === 'ArrowRight') {
        event.preventDefault()
        onGo(step + 1)
      } else if (event.key === 'ArrowLeft') {
        event.preventDefault()
        onGo(step - 1)
      } else if (event.key === 'Escape') {
        setBig(null)
      } else if ((event.key === 'Enter' || event.key === ' ') && target?.closest?.('[data-copy]')) {
        event.preventDefault()
        void copy(target.closest<HTMLElement>('[data-copy]')!)
      }
    }
    doc.addEventListener('keydown', onKey)
    return () => doc.removeEventListener('keydown', onKey)
  })

  // El temporizador que quita el aviso de copiado.
  useEffect(() => {
    if (!toast) return
    const timer = setTimeout(() => setToast(''), TOAST_MS)
    return () => clearTimeout(timer)
  }, [toast])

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

  function onClick(event: MouseEvent<HTMLDivElement>) {
    const target = event.target as Element
    const copyNode = target.closest<HTMLElement>('[data-copy]')
    if (copyNode) {
      event.preventDefault()
      void copy(copyNode)
      return
    }
    // Un enlace del texto se abre en otra pestaña: la página de /compacto sigue debajo.
    const link = target.closest<HTMLAnchorElement>('.ov__text a[href], .ov__needs a[href]')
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

  const current = guide.steps[step]
  const atEnd = step >= total - 1

  return (
    <div className="ov" data-size={size} onClick={onClick}>
      <header className="ov__top">
        <div className="ov__head">
          <p className="ov__title">{title}</p>
          <p className="ov__where">{s.step(step + 1, total)}</p>
        </div>
        <button type="button" className="ov__tool" aria-label={s.textSize} onClick={changeSize}>
          Aa
        </button>
        <div className="ov__bar" aria-hidden="true">
          <i style={{ '--p': total ? (step + 1) / total : 0 } as CSSProperties} />
        </div>
      </header>
      {guide.needs.length > 0 && (
        <details className="ov__needs">
          <summary>
            <Chevron dir="down" />
            {s.needs}
          </summary>
          <ul role="list">
            {guide.needs.map((row, index) => (
              <li key={index} dangerouslySetInnerHTML={{ __html: row }} />
            ))}
          </ul>
        </details>
      )}
      <div className="ov__steps" ref={stepsRef}>
        {current && <Step key={step} step={current} back={back} onBig={setBig} />}
      </div>
      <footer className="ov__nav">
        {kind === 'popup' && <p className="ov__warn">{s.notOnTop}</p>}
        <button
          type="button"
          className="ov__prev"
          title={s.keys}
          disabled={step === 0}
          onClick={() => onGo(step - 1)}
        >
          <Chevron dir="prev" />
          {s.prev}
        </button>
        <button
          type="button"
          className="ov__next"
          title={s.keys}
          disabled={atEnd}
          onClick={() => onGo(step + 1)}
        >
          {atEnd ? (
            s.last
          ) : (
            <>
              {s.next}
              <Chevron dir="next" />
            </>
          )}
        </button>
      </footer>
      <p className="ov__toast" role="status" data-on={toast ? '' : undefined}>
        {toast}
      </p>
      {big && (
        <button
          type="button"
          className="ov__big"
          aria-label={s.closeBig}
          onClick={() => setBig(null)}
        >
          {/* eslint-disable-next-line @next/next/no-img-element -- la captura entera, como en el visor de la página */}
          <img src={big} alt="" />
        </button>
      )}
    </div>
  )
}

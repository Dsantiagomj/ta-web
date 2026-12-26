'use client'

import { useEffect, useRef, useState, type CSSProperties } from 'react'

import type { OverlayKind } from './open-window'
import type { OverlayGuide, OverlayStep } from './read-guide'
import { overlayStrings as s } from './strings'
import {
  Chevron,
  StepText,
  useArrowKeys,
  useWindowTools,
  WindowLayers,
  type OnBig,
} from './window-parts'

/** Un paso: su texto y, plegadas, sus capturas. Va con key del paso: al cambiar, empieza cerrado. */
function Step({ step, back, onBig }: { step: OverlayStep; back: boolean; onBig: OnBig }) {
  // La dirección de la entrada se fija al montar: otro render no repite la animación.
  const [fromBack] = useState(back)
  return (
    <section className="ov__step" data-back={fromBack ? '' : undefined}>
      <StepText step={step} onBig={onBig} />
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
  const { size, changeSize, big, showBig, closeBig, onClick } = useWindowTools(win, title)
  useArrowKeys(win, (delta) => onGo(step + delta))
  // Hacia dónde se movió, para la entrada del paso: se compara con el anterior al cambiar.
  const [shown, setShown] = useState(step)
  const [back, setBack] = useState(false)
  if (step !== shown) {
    setShown(step)
    setBack(step < shown)
  }
  const stepsRef = useRef<HTMLDivElement>(null)

  // El DOM de la ventana: un paso nuevo empieza arriba de su scroll.
  useEffect(() => {
    stepsRef.current?.scrollTo?.({ top: 0 })
  }, [step])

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
        <details className="fold ov__needs">
          <summary className="fold__s">
            <Chevron dir="down" className="fold__c" />
            <span>{s.needs}</span>
          </summary>
          <ul role="list">
            {guide.needs.map((row, index) => (
              // `copyhost` contiene la capa que hace clicable la fila (.copyname::after): sin ella
              // cubría la ventana entera y nada más respondía.
              <li key={index} className="copyhost" dangerouslySetInnerHTML={{ __html: row }} />
            ))}
          </ul>
        </details>
      )}
      <div className="ov__steps" ref={stepsRef}>
        {current && <Step key={step} step={current} back={back} onBig={showBig} />}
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
      <WindowLayers big={big} onCloseBig={closeBig} />
    </div>
  )
}

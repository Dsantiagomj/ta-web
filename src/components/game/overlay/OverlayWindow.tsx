'use client'

import { useEffect, useRef, useState, type CSSProperties } from 'react'

import { useMinimize } from './minimize'
import type { OverlayKind } from './open-window'
import type { PageDone } from './page-done'
import type { OverlayGuide, OverlayStep } from './read-guide'
import { overlayStrings as s } from './strings'
import {
  Chevron,
  StepText,
  useArrowKeys,
  useSettingsPanel,
  useWindowTools,
  WindowLayers,
  type OnBig,
} from './window-parts'

function CheckIcon() {
  return (
    <svg viewBox="0 0 16 16" aria-hidden="true">
      <path
        d="M3.5 8.5l3 3 6-7"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}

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
  done,
}: {
  win: Window
  kind: OverlayKind
  title: string
  guide: OverlayGuide
  step: number
  onGo: (step: number) => void
  /** La misión de la guía con el personaje activo; null si la guía no tiene misión que marcar. */
  done: PageDone | null
}) {
  const total = guide.steps.length
  const { size, big, showBig, closeBig, say, onClick } = useWindowTools(win, title)
  const settings = useSettingsPanel(win)
  const minimize = useMinimize(win)
  useArrowKeys(win, settings.isOpen, (delta) => onGo(step + delta))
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
    <div
      className="ov"
      data-size={size}
      data-min={minimize.isMin ? '' : undefined}
      onClick={onClick}
    >
      <header className="ov__top" inert={settings.isOpen}>
        <div className="ov__head">
          <p className="ov__title" title={title}>
            {title}
          </p>
          <p className="ov__where">
            {s.step(step + 1, total)}
            {done?.is && (
              <>
                {' · '}
                <b>{s.isDone}</b>
              </>
            )}
          </p>
        </div>
        <div className="ov__tools">
          {!minimize.isMin && settings.button}
          {minimize.button}
        </div>
        <div className="ov__bar" aria-hidden="true">
          <i style={{ '--p': total ? (step + 1) / total : 0 } as CSSProperties} />
        </div>
      </header>
      {guide.needs.length > 0 && (
        <details className="fold ov__needs" inert={settings.isOpen}>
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
      <div className="ov__steps" ref={stepsRef} inert={settings.isOpen}>
        {current && <Step key={step} step={current} back={back} onBig={showBig} />}
      </div>
      <footer className="ov__nav" inert={settings.isOpen}>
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
        {atEnd && done ? (
          <button
            type="button"
            className="ov__next ov__done"
            aria-pressed={done.is}
            data-done={done.is ? '' : undefined}
            disabled={done.locked}
            onClick={() => {
              if (!done.toggle()) say(s.notMarked)
              else say(done.is ? s.undoneFor(done.who) : s.doneFor(done.who))
            }}
          >
            {!done.is && <CheckIcon />}
            {done.is ? s.undo : s.markDone}
          </button>
        ) : (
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
        )}
      </footer>
      {settings.panel}
      <WindowLayers big={big} onCloseBig={closeBig} />
    </div>
  )
}

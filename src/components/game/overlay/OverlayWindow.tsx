'use client'

import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'

import { useMinimize } from './minimize'
import type { OverlayKind } from './open-window'
import { usePageDone } from './page-done'
import type { OverlayGuide, OverlayNext, OverlayStep } from './read-guide'
import { useSearchPanel, type SearchProps } from './SearchPanel'
import { useStoredDone } from './stored-done'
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
function Step({
  step,
  back,
  onBig,
  children,
}: {
  step: OverlayStep
  back: boolean
  onBig: OnBig
  children?: ReactNode
}) {
  // La dirección de la entrada se fija al montar: otro render no repite la animación.
  const [fromBack] = useState(back)
  return (
    <section className="ov__step" data-back={fromBack ? '' : undefined}>
      <StepText step={step} onBig={onBig} />
      {children}
    </section>
  )
}

/** La siguiente misión del logro, al final del último paso: la misma tarjeta que cierra la guía. */
function NextCard({
  next,
  busy,
  onNext,
}: {
  next: OverlayNext
  busy: boolean
  onNext: () => void
}) {
  return (
    <button type="button" className="ov__nextq" disabled={busy} onClick={onNext}>
      <span className="ov__nextk">{s.nextQuest}</span>
      <span className="ov__nextt">{next.title}</span>
      {next.meta && <span className="ov__nextm">{next.meta}</span>}
    </button>
  )
}

/**
 * La guía dentro de la ventana (DESIGN.md, Game overlay): un paso a la vez (L124, opción A),
 * con «Anterior» y «Siguiente» y las flechas del teclado. Arriba el título, el paso y una barra
 * de progreso; Necesitarás plegado. Las coordenadas y los objetos se copian como en la página. En
 * el último paso, la siguiente misión del logro, que sigue en esta misma ventana.
 * Vive en la ventana (createPortal) pero el paso lo lleva GuideOverlay, en la página.
 */
export function OverlayWindow({
  win,
  kind,
  title,
  guide,
  step,
  own,
  first,
  onGo,
  onNext,
  search,
  returnTo,
}: {
  win: Window
  kind: OverlayKind
  title: string
  guide: OverlayGuide
  step: number
  /** Es la guía de la página: «Marcar como hecha» pulsa su botón. */
  own: boolean
  /** No hay nada antes: el primer paso de la guía por la que se abrió la ventana. */
  first: boolean
  onGo: (step: number) => void
  /** Pasa a la siguiente misión del logro; si no puede, devuelve el aviso que lo dice. */
  onNext: () => Promise<string | null>
  /** El buscador: abre otra guía en esta ventana. */
  search?: SearchProps
  /** Abierta encima de la checklist: la línea de arriba vuelve a ella. */
  returnTo?: { label: string; onReturn: () => void }
}) {
  const total = guide.steps.length
  const onPage = usePageDone()
  const stored = useStoredDone(own ? null : guide.mark)
  // La misión de la guía con el personaje activo; null si la guía no tiene misión que marcar.
  const done = own ? onPage : stored
  const [busy, setBusy] = useState(false)
  const { size, big, showBig, closeBig, say, onClick } = useWindowTools(win, title)
  const settings = useSettingsPanel(win)
  const finder = useSearchPanel(win, search ?? null)
  const minimize = useMinimize(win)
  const covered = settings.isOpen || finder.isOpen
  useArrowKeys(win, covered, (delta) => onGo(step + delta))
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
  const next = atEnd ? guide.next : null

  async function goNext() {
    setBusy(true)
    const problem = await onNext()
    if (problem) say(problem)
    setBusy(false)
  }
  // Con tres botones abajo, «Anterior» es solo su flecha: el del medio cabe en una línea.
  const three = Boolean(next && done)
  const nextCard = next && <NextCard next={next} busy={busy} onNext={() => void goNext()} />

  return (
    <div
      className="ov"
      data-return={returnTo ? '' : undefined}
      data-size={size}
      data-min={minimize.isMin ? '' : undefined}
      onClick={onClick}
    >
      {returnTo && (
        <button type="button" className="ov__return" inert={covered} onClick={returnTo.onReturn}>
          <Chevron dir="prev" />
          {returnTo.label}
        </button>
      )}
      <header className="ov__top" inert={covered}>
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
          {!minimize.isMin && finder.button}
          {!minimize.isMin && settings.button}
          {minimize.button}
        </div>
        <div className="ov__bar" aria-hidden="true">
          <i style={{ '--p': total ? (step + 1) / total : 0 } as CSSProperties} />
        </div>
      </header>
      {guide.needs.length > 0 && (
        <details className="fold ov__needs" inert={covered}>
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
      <div className="ov__steps" ref={stepsRef} inert={covered}>
        {current ? (
          <Step key={step} step={current} back={back} onBig={showBig}>
            {nextCard}
          </Step>
        ) : (
          nextCard
        )}
      </div>
      <footer className="ov__nav" data-next={three ? '' : undefined} inert={covered}>
        {kind === 'popup' && <p className="ov__warn">{s.notOnTop}</p>}
        <button
          type="button"
          className="ov__prev"
          title={s.keys}
          aria-label={three ? s.prev : undefined}
          disabled={first}
          onClick={() => onGo(step - 1)}
        >
          <Chevron dir="prev" />
          {!three && s.prev}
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
        ) : next ? null : (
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
        {next && (
          <button
            type="button"
            className="ov__next ov__go"
            title={next.title}
            aria-label={s.nextQuestLabel(next.title)}
            aria-busy={busy}
            disabled={busy}
            onClick={() => void goNext()}
          >
            {!done && s.nextQuest}
            <Chevron dir="next" />
          </button>
        )}
      </footer>
      {settings.panel}
      {finder.panel}
      <WindowLayers big={big} onCloseBig={closeBig} />
    </div>
  )
}

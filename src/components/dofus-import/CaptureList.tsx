import { useEffect, useRef, type RefObject } from 'react'

import type { Catalog } from '@/lib/dofus-import/catalog'
import { pendingOf, type Capture } from '@/lib/dofus-import/client/captures'

import { describeCapture, type CaptureText } from './describe-capture'
import { importStrings } from './import-strings'
import { CrossIcon } from './ZoneDialog'

const s = importStrings.captures

/** Las capturas subidas, en fila, cada una con lo que se leyó de ella. */
export function CaptureList({
  captures,
  catalog,
  disabled,
  moreRef,
  onMore,
  onRestart,
  onRemove,
  onRetry,
  onAccept,
}: {
  captures: readonly Capture[]
  catalog: Catalog
  disabled: boolean
  moreRef: RefObject<HTMLButtonElement | null>
  onMore: () => void
  onRestart: () => void
  onRemove: (id: number) => void
  onRetry: (id: number) => void
  onAccept: (id: number) => void
}) {
  const pending = pendingOf(captures)
  const listRef = useRef<HTMLUListElement>(null)
  const settled = pending === 0
  // Al reordenarse, el navegador sigue a la tarjeta que se veía: se vuelve al principio.
  useEffect(() => {
    if (settled) listRef.current?.scrollTo?.({ left: 0 })
  }, [settled])
  const cards = captures.map((capture, index) => {
    const text = describeCapture(capture, catalog)
    return { capture, text, n: index + 1, asks: Boolean(text.bad || text.question) }
  })
  // Al terminar de leer, delante las que piden algo.
  if (settled) cards.sort((a, b) => Number(b.asks) - Number(a.asks))
  return (
    <section className="imp-caps" aria-labelledby="imp-caps-h">
      <div className="imp-caps__head">
        <div>
          <h2 className="imp-h" id="imp-caps-h">
            {s.title}
          </h2>
          <p className="imp-sub" role="status">
            {pending > 0
              ? s.reading(captures.length - pending + 1, captures.length)
              : s.read(captures.length)}
          </p>
        </div>
        <div className="imp-actions">
          <button
            ref={moreRef}
            type="button"
            className="mb-btn mb-btn--secondary"
            onClick={onMore}
            disabled={disabled}
          >
            {s.more}
          </button>
          <button
            type="button"
            className="mb-btn mb-btn--ghost"
            onClick={onRestart}
            disabled={disabled}
          >
            {s.restart}
          </button>
        </div>
      </div>
      {/* Con foco para poder recorrerla con el teclado aunque no quepa entera. */}
      <ul ref={listRef} className="imp-caps__list" tabIndex={0} aria-labelledby="imp-caps-h">
        {cards.map(({ capture, text, n, asks }) => (
          <CaptureCard
            key={capture.id}
            capture={capture}
            text={text}
            asks={asks}
            n={n}
            disabled={disabled}
            onRemove={() => onRemove(capture.id)}
            onRetry={() => onRetry(capture.id)}
            onAccept={() => onAccept(capture.id)}
          />
        ))}
      </ul>
    </section>
  )
}

function CaptureCard({
  capture,
  text: { title, detail, question },
  asks,
  n,
  disabled,
  onRemove,
  onRetry,
  onAccept,
}: {
  capture: Capture
  text: CaptureText
  asks: boolean
  n: number
  disabled: boolean
  onRemove: () => void
  onRetry: () => void
  onAccept: () => void
}) {
  return (
    <li className="imp-cap" data-state={asks ? 'asks' : capture.state}>
      {/* eslint-disable-next-line @next/next/no-img-element -- una imagen del propio jugador, en un blob */}
      <img className="imp-cap__img" src={capture.url} alt={s.alt(n)} />
      <button
        type="button"
        className="imp-x imp-cap__x"
        aria-label={s.remove(n)}
        onClick={onRemove}
        disabled={disabled}
      >
        <CrossIcon />
      </button>
      <p className="imp-cap__title">{title}</p>
      {detail && <p className="imp-cap__detail">{detail}</p>}
      {capture.state === 'failed' && (
        <button
          type="button"
          className="mb-btn mb-btn--secondary mb-btn--sm"
          aria-label={s.retryLabel(n)}
          onClick={onRetry}
          disabled={disabled}
        >
          {s.retry}
        </button>
      )}
      {question && (
        <>
          <p className="imp-cap__detail">{s.hiddenTab(question)}</p>
          <button
            type="button"
            className="mb-btn mb-btn--secondary mb-btn--sm"
            aria-label={s.yesLabel(question, n)}
            onClick={onAccept}
            disabled={disabled}
          >
            {s.yes}
          </button>
        </>
      )}
    </li>
  )
}

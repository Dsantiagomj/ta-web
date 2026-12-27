import type { RefObject } from 'react'

import type { Catalog } from '@/lib/dofus-import/catalog'
import { pendingOf, type Capture } from '@/lib/dofus-import/client/captures'

import { describeCapture } from './describe-capture'
import { importStrings } from './import-strings'

const s = importStrings.captures

function CrossIcon() {
  return (
    <svg viewBox="0 0 16 16" aria-hidden="true">
      <path d="M4 4l8 8M12 4l-8 8" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
    </svg>
  )
}

/** Las capturas subidas, cada una con lo que se leyó de ella. */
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
  return (
    <section className="imp-caps" aria-labelledby="imp-caps-h">
      <h2 className="imp-h" id="imp-caps-h">
        {s.title}
      </h2>
      <p className="imp-caps__state" role="status">
        {pending > 0
          ? s.reading(captures.length - pending + 1, captures.length)
          : s.read(captures.length)}
      </p>
      {/* Con foco para poder bajar por ella con el teclado aunque no quepa entera. */}
      <ul className="imp-caps__list" tabIndex={0} aria-labelledby="imp-caps-h">
        {captures.map((capture, index) => (
          <CaptureRow
            key={capture.id}
            capture={capture}
            n={index + 1}
            catalog={catalog}
            disabled={disabled}
            onRemove={() => onRemove(capture.id)}
            onRetry={() => onRetry(capture.id)}
            onAccept={() => onAccept(capture.id)}
          />
        ))}
      </ul>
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
    </section>
  )
}

function CaptureRow({
  capture,
  n,
  catalog,
  disabled,
  onRemove,
  onRetry,
  onAccept,
}: {
  capture: Capture
  n: number
  catalog: Catalog
  disabled: boolean
  onRemove: () => void
  onRetry: () => void
  onAccept: () => void
}) {
  const { title, detail, bad, question } = describeCapture(capture, catalog)
  return (
    <li className="imp-cap" data-bad={bad ? '' : undefined}>
      {/* eslint-disable-next-line @next/next/no-img-element -- una imagen del propio jugador, en un blob */}
      <img className="imp-cap__img" src={capture.url} alt={s.alt(n)} />
      <div>
        <p className="imp-cap__title">{title}</p>
        {detail && <p className="imp-cap__detail">{detail}</p>}
        {capture.state === 'reading' && (
          <div className="progress imp-cap__bar" aria-hidden="true">
            <span className="progress__fill" />
          </div>
        )}
        {capture.state === 'failed' && (
          <button
            type="button"
            className="mb-btn mb-btn--secondary mb-btn--sm imp-cap__act"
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
              className="mb-btn mb-btn--secondary mb-btn--sm imp-cap__act"
              aria-label={s.yesLabel(question, n)}
              onClick={onAccept}
              disabled={disabled}
            >
              {s.yes}
            </button>
          </>
        )}
      </div>
      <button
        type="button"
        className="imp-cap__x"
        aria-label={s.remove(n)}
        onClick={onRemove}
        disabled={disabled}
      >
        <CrossIcon />
      </button>
    </li>
  )
}

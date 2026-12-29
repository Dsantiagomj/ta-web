import type { ReactNode, RefObject } from 'react'

import type { Character } from '@/components/members/personaje/CharacterForm'
import { ProgressTrack } from '@/components/ui/ProgressBar'
import type { SaveResult } from '@/lib/dofus-import/client/save'

import { CharacterName, CharacterPick } from './CharacterPick'
import { importStrings } from './import-strings'
import type { ResultView } from './result-view'

const s = importStrings

/** Lo que va junto al mapa antes de subir nada: qué hace, a quién y el botón. */
export function StartPanel({
  characters,
  selected,
  chooseRef,
  onPick,
  onChoose,
}: {
  characters: Character[]
  selected: string
  chooseRef: RefObject<HTMLButtonElement | null>
  onPick: (id: string) => void
  onChoose: () => void
}) {
  return (
    <div className="imp-side__in">
      <p className="mb-lead">{s.lead}</p>
      <CharacterPick characters={characters} selected={selected} onPick={onPick} />
      <div className="imp-up">
        <button ref={chooseRef} type="button" className="mb-btn mb-btn--primary" onClick={onChoose}>
          {s.upload.choose}
        </button>
        <p>
          <span className="imp-up__mouse">
            {s.upload.paste.before} <kbd>{s.upload.paste.keys}</kbd>.{' '}
          </span>
          {s.upload.formats}
        </p>
      </div>
    </div>
  )
}

/** Mientras se lee y al revisarlo: cuántas van y por qué. */
export function CountPanel({
  view,
  total,
  reading,
  target,
  headingRef,
  onChange,
}: {
  /** Sin él, aún no se ha leído nada que valga. */
  view: ResultView | null
  /** Las que el juego da por terminadas, si se vio la pestaña. */
  total: number | null
  reading: boolean
  target: Character
  headingRef: RefObject<HTMLHeadingElement | null>
  /** Sin él no hay otro personaje al que cambiar. */
  onChange?: () => void
}) {
  const count = view?.count ?? 0
  const [title, hint] = reading
    ? [s.result.waiting, s.result.waitingHint]
    : count > 0
      ? [s.result.title]
      : [s.result.nothing, s.result.nothingHint]
  return (
    <div className="imp-side__in imp-count">
      <h2 ref={headingRef} className="imp-side__h" id="imp-res-h" tabIndex={-1}>
        {title}
      </h2>
      <p className="imp-n">
        <BigNumber value={count} /> {s.result.unit(count)}
      </p>
      <p className="imp-sub">
        {view && view.reasons.length > 0
          ? `${view.reasons.map(([reason, n]) => s.result.why[reason](n)).join(', ')}.`
          : hint}
      </p>
      {total !== null && <InGame have={Math.min(count, total)} total={total} />}
      <p className="imp-for">
        {s.character.for}
        <CharacterName character={target} />
        {onChange && (
          <button
            type="button"
            className="mb-btn mb-btn--ghost mb-btn--sm"
            aria-label={s.character.changeLabel(target.name)}
            onClick={onChange}
          >
            {s.character.change}
          </button>
        )}
      </p>
    </div>
  )
}

export type Saved = Extract<SaveResult, { status: 'ok' }> & { name: string }

/** Lo que quedó marcado y a dónde seguir. */
export function DonePanel({
  saved,
  next,
  headingRef,
  onMore,
}: {
  saved: Saved
  next?: string
  headingRef: RefObject<HTMLHeadingElement | null>
  onMore: () => void
}) {
  const { added, already, name } = saved
  return (
    <div className="imp-side__in imp-done">
      {added > 0 ? (
        <h2 ref={headingRef} className="imp-n" tabIndex={-1}>
          <BigNumber value={added} /> {s.done.unit(added)}
        </h2>
      ) : (
        <h2 ref={headingRef} className="imp-side__h" tabIndex={-1}>
          {s.done.allThere}
        </h2>
      )}
      <p>{added > 0 ? s.done.body(name) : s.done.none(name)}</p>
      {added > 0 && already > 0 && <p>{s.done.already(already)}</p>}
      {added > 0 && <p>{s.done.undo}</p>}
      <div className="imp-actions">
        {/* `<a>` y no `Link`: carga entera a propósito (DESIGN.md, Motion) */}
        <a className="mb-btn mb-btn--primary" href={next ?? '/cuenta/personaje'}>
          {next ? s.done.next : s.done.characters}
        </a>
        <button type="button" className="mb-btn mb-btn--ghost" onClick={onMore}>
          {s.done.more}
        </button>
      </div>
    </div>
  )
}

/** El número grande. Lo que se ve cuenta hasta él (dofus-import.css); lo que se oye, ya está. */
const BigNumber = ({ value }: { value: number }): ReactNode => (
  <>
    <b className="imp-n__big" style={{ '--n': value } as React.CSSProperties} aria-hidden="true" />
    <span className="sr-only">{value}</span>
  </>
)

/** Cuántas de las que el juego da por terminadas ya están. */
function InGame({ have, total }: { have: number; total: number }) {
  return (
    <div className="imp-total">
      <p>{have >= total ? s.result.all(total) : s.result.missing(total, total - have)}</p>
      <ProgressTrack value={have} max={total} label={s.result.bar} />
    </div>
  )
}

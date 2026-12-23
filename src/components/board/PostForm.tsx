import { useId, useRef, useState, type FormEvent } from 'react'

import { call } from '@/components/game/comments/call'
import { MAX_NEEDED, POST_MAX_CHARS } from '@/lib/board/limits'

import { errorText } from './logic'
import { Face, TargetArt } from './PostRow'
import { boardStrings as s } from './strings'
import type { BoardMember, BoardPost, BoardTarget, PlaceView, WriteAnswer } from './types'
import { useDraft } from './use-draft'
import { chosenOf, settleWho, type Who, type WhoError } from './who'
import { NoCharacter, WhoFields } from './WhoFields'

// Publicar un anuncio (C1; DESIGN.md, Notice board): para qué, cuánta gente falta, el nivel y el
// mensaje. Se baja al ir a publicar (later.tsx).

const keyOf = ({ kind, ref }: Pick<BoardTarget, 'kind' | 'ref'>) => `${kind}:${ref}`

type Fields = Who & { target: string; needed: number; body: string }

export function PostForm({
  place,
  mine,
  member,
  onOpen,
  onPublished,
  onOther,
}: {
  place: PlaceView
  /** Los anuncios abiertos de quien mira en este sitio: no se repite el mismo. */
  mine: BoardPost[]
  member: BoardMember
  onOpen: (id: string) => void
  onPublished: (answer: WriteAnswer) => void
  /** Se eligió a mano para qué: vuelve a elegirlo. */
  onOther?: () => void
}) {
  const id = useId()
  const { targets } = place
  const [draft, change, clear] = useDraft<Fields>(`form:${place.href}`, {
    target: '',
    needed: 3,
    body: '',
  })
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<WhoError | null>(null)
  // El que ya tiene y no sale en esta lista: completo, o de otro servidor.
  const [taken, setTaken] = useState<{ target: string; id: string } | null>(null)
  const form = useRef<HTMLFormElement>(null)

  const target = targets.find((one) => keyOf(one) === draft.target) ?? targets[0]
  const character = chosenOf(member.characters, draft)
  if (!character) return <NoCharacter />
  if (!target) return null
  const already =
    mine.find((post) => keyOf(post.target) === keyOf(target) && post.server === character.server)
      ?.id ?? (taken?.target === keyOf(target) ? taken.id : undefined)

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    if (busy) return
    setBusy(true)
    setError(null)
    const known = await settleWho(character, draft)
    if ('error' in known) {
      setBusy(false)
      setError(known.error)
      // Los campos ya están: el foco va al que falta.
      requestAnimationFrame(() =>
        form.current?.querySelector<HTMLElement>('[aria-invalid]')?.focus(),
      )
      return
    }
    if (known.server) member.learn(character.id, { server: known.server })
    const { status, data } = await call<WriteAnswer>('/api/tablero', {
      method: 'POST',
      body: {
        kind: target.kind,
        ref: target.ref,
        profileId: character.id,
        level: known.level,
        needed: draft.needed,
        body: draft.body,
      },
    })
    setBusy(false)
    if (status === 201 && data) {
      member.learn(character.id, { level: known.level })
      clear()
      return onPublished(data)
    }
    if (data?.error === 'already_posted' && typeof data.post === 'string') {
      return setTaken({ target: keyOf(target), id: data.post })
    }
    setError({ text: errorText('publish', status, data?.error) })
  }

  return (
    <form className="tb-form" ref={form} onSubmit={submit} noValidate>
      <fieldset className="tb-field">
        <legend>{s.form.what}</legend>
        <div className="tb-opts" data-many={targets.length > 4 ? '' : undefined}>
          {targets.map((one) => (
            <label key={keyOf(one)} className="tb-opt">
              <input
                type="radio"
                name={`${id}-t`}
                checked={one === target}
                onChange={() => change({ target: keyOf(one) })}
              />
              <TargetArt target={one} size="sm" />
              <span>
                <b>{one.name}</b>
                <small>{s.form.kinds[one.kind]}</small>
              </span>
            </label>
          ))}
        </div>
        {onOther && (
          <button type="button" className="tb-btn tb-other" data-tone="ghost" onClick={onOther}>
            {s.form.other}
          </button>
        )}
      </fieldset>
      {already ? (
        <div className="tb-note" role="status">
          <p>
            <b>{s.form.already}</b> {s.form.alreadyHow}
          </p>
          <button type="button" className="tb-btn" onClick={() => onOpen(already)}>
            {s.form.openIt}
          </button>
        </div>
      ) : (
        <>
          <div className="tb-two">
            <div className="tb-field">
              <span className="tb-lab" id={`${id}-n`}>
                {s.form.needed}
              </span>
              <div className="tb-step" role="group" aria-labelledby={`${id}-n`}>
                <button
                  type="button"
                  aria-label={s.form.less}
                  aria-disabled={draft.needed === 1}
                  onClick={() => change({ needed: Math.max(1, draft.needed - 1) })}
                >
                  −
                </button>
                <output aria-live="polite">{draft.needed}</output>
                <button
                  type="button"
                  aria-label={s.form.more}
                  aria-disabled={draft.needed === MAX_NEEDED}
                  onClick={() => change({ needed: Math.min(MAX_NEEDED, draft.needed + 1) })}
                >
                  +
                </button>
              </div>
            </div>
            <WhoFields
              characters={member.characters}
              who={draft}
              onChange={change}
              error={error}
              errorId={`${id}-e`}
            />
          </div>
          <div className="tb-field">
            <label htmlFor={`${id}-b`}>{s.form.body}</label>
            <textarea
              id={`${id}-b`}
              className="tb-input"
              rows={3}
              maxLength={POST_MAX_CHARS}
              placeholder={s.form.placeholder}
              value={draft.body}
              onChange={(event) => change({ body: event.target.value })}
            />
          </div>
          <div className="tb-by">
            <Face person={character} size="sm" />
            <p>
              <b>
                {s.form.as} {character.name}
              </b>
              <span>
                {[character.breed, character.server ?? draft.server].filter(Boolean).join(' · ')}
              </span>
            </p>
          </div>
          <p className="tb-quiet">
            {s.form.where[target.kind]} {s.form.lasts}
          </p>
          {error && error.field !== 'level' && (
            <p className="tb-err" id={`${id}-e`} role="alert">
              {error.text}
            </p>
          )}
          <div className="tb-acts tb-acts--end">
            <button type="submit" className="tb-btn" data-tone="primary" aria-disabled={busy}>
              {busy ? s.form.submitting : s.form.submit}
            </button>
          </div>
        </>
      )}
    </form>
  )
}

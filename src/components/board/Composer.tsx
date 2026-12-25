import { useId, useRef, useState, type ReactNode } from 'react'

import { call } from '@/components/game/comments/call'
import { JOIN_TEXT, MESSAGE_MAX_CHARS } from '@/lib/board/limits'

import { Face } from './Face'
import { errorText, writerOf } from './logic'
import { boardStrings as s } from './strings'
import type { BoardMember, PostDetail, WriteAnswer } from './types'
import { useDraft } from './use-draft'
import { chosenOf, settleWho, type Who, type WhoError } from './who'
import { NoCharacter, WhoFields } from './WhoFields'

/**
 * Escribir en la conversación. La primera vez se elige con quién se responde y se dice su nivel;
 * después se sigue siempre con ese personaje, y no hay nada que elegir. «Quiero unirme» es una primera
 * respuesta ya escrita: quién entra lo decide el autor.
 */
export function Composer({
  detail: { post, conversation },
  member,
  onSent,
  onRefused,
}: {
  detail: PostDetail
  member: BoardMember
  /** `first`: acaba de entrar en la conversación; `asked`, con «Quiero unirme». */
  onSent: (answer: WriteAnswer, first: boolean, asked: boolean) => void
  /** El servidor dice que las cosas ya no están así: hay que releer. */
  onRefused: () => void
}) {
  const id = useId()
  const [draft, change, clear] = useDraft<Who & { body: string }>(`say:${post.id}`, { body: '' })
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<WhoError | null>(null)
  const form = useRef<HTMLFormElement>(null)
  const field = useRef<HTMLTextAreaElement>(null)

  const first = !conversation
  const character = first ? chosenOf(member.characters, draft) : undefined
  if (first && !character) return <NoCharacter />
  const writer = character ?? writerOf(post, conversation!, member.characters)

  const send = async (asked: boolean) => {
    const body = asked ? JOIN_TEXT : draft.body
    if (busy || !body.trim()) return
    setBusy(true)
    setError(null)
    let level: number | undefined
    if (character) {
      const known = await settleWho(character, draft)
      if ('error' in known) {
        setBusy(false)
        setError(known.error)
        requestAnimationFrame(() =>
          form.current?.querySelector<HTMLElement>('[aria-invalid]')?.focus(),
        )
        return
      }
      level = known.level
      if (known.server) member.learn(character.id, { server: known.server })
    }
    const { status, data } = await call<WriteAnswer>(`/api/tablero/${post.id}/mensajes`, {
      method: 'POST',
      body: { body, ...(character && { profileId: character.id, level }) },
    })
    setBusy(false)
    if (status === 201 && data) {
      if (character) member.learn(character.id, { level })
      // Lo que se escribió y no se mandó sigue ahí, para la conversación.
      if (!asked || !draft.body.trim()) clear()
      if (!asked) field.current?.focus({ preventScroll: true })
      return onSent(data, first, asked)
    }
    setError({ text: errorText(s.errors.message, status, data?.error) })
    if (status === 404 || status === 409) onRefused()
  }

  /** Con quién se escribe, qué falta y el botón principal. */
  const foot = (button: ReactNode) => (
    <>
      {error && error.field !== 'level' && (
        <p className="tb-err" id={`${id}-e`} role="alert">
          {error.text}
        </p>
      )}
      <div className="tb-say__r">
        {writer && <Face person={writer} size="sm" />}
        <span>
          {writer && (
            <>
              {first ? s.say.replyAs : s.say.as} <b>{writer.name}</b>
            </>
          )}
        </span>
        {button}
      </div>
    </>
  )
  const submit = (
    <button
      type="submit"
      className="tb-btn"
      data-tone={first ? undefined : 'primary'}
      disabled={!draft.body.trim()}
      aria-disabled={busy}
    >
      {busy ? s.say.sending : first ? s.say.reply : s.say.send}
    </button>
  )

  return (
    <form
      method="post"
      className="tb-say"
      data-first={first ? '' : undefined}
      ref={form}
      onSubmit={(event) => {
        event.preventDefault()
        void send(false)
      }}
      noValidate
    >
      {first && (
        <>
          <p className="tb-quiet">{s.say.joinHint(post.author.name)}</p>
          <div className="tb-two">
            <WhoFields
              characters={member.characters}
              who={draft}
              onChange={change}
              error={error}
              errorId={`${id}-e`}
            />
          </div>
          {foot(
            <button
              type="button"
              className="tb-btn"
              data-tone="primary"
              aria-disabled={busy}
              onClick={() => void send(true)}
            >
              {s.say.join}
            </button>,
          )}
        </>
      )}
      <label className="sr-only" htmlFor={`${id}-b`}>
        {first ? s.say.replyLabel : s.say.label}
      </label>
      <textarea
        id={`${id}-b`}
        ref={field}
        className="tb-input"
        rows={2}
        maxLength={MESSAGE_MAX_CHARS}
        placeholder={first ? s.say.replyPlaceholder : s.say.placeholder}
        value={draft.body}
        onChange={(event) => change({ body: event.target.value })}
      />
      {first ? <div className="tb-acts tb-acts--end">{submit}</div> : foot(submit)}
    </form>
  )
}

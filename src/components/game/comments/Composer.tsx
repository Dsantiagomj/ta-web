import { useId, useState } from 'react'

import { COMMENT_MAX_CHARS } from '@/lib/comments/rules'

import { CommentHead } from './CommentHead'
import { counterLabel } from './logic'
import { commentStrings as s } from './strings'
import type { CommentAuthor } from './types'

/** La caja de escribir, con el nombre con el que sale el comentario y lo que queda por escribir. */
export function Composer({
  author,
  onPost,
}: {
  author: CommentAuthor
  onPost: (body: string) => Promise<string | null>
}) {
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const inputId = useId()
  const left = counterLabel([...text].length)

  const submit = async (event: React.FormEvent) => {
    event.preventDefault()
    if (!text.trim() || busy) return
    setBusy(true)
    setError('')
    const failed = await onPost(text)
    setBusy(false)
    if (failed) setError(failed)
    else setText('')
  }

  return (
    <form method="post" className="cmt-compose" onSubmit={submit} noValidate>
      <CommentHead author={author} />
      <div className="cmt-compose__main">
        <label className="cmt-sr" htmlFor={inputId}>
          {s.composer.label}
        </label>
        <textarea
          id={inputId}
          className="cmt-input"
          rows={3}
          maxLength={COMMENT_MAX_CHARS}
          placeholder={s.composer.placeholder}
          value={text}
          onChange={(event) => setText(event.target.value)}
        />
        <div className="cmt-compose__row">
          <span className="cmt-compose__as">
            {s.composer.as}
            <strong title={author.name}>{author.name}</strong>
          </span>
          <span className="cmt-count" aria-live="polite" data-near={left ? '' : undefined}>
            {left}
          </span>
          <button
            type="submit"
            className="cmt-btn"
            data-tone="primary"
            disabled={!text.trim() || busy}
          >
            {busy ? s.composer.publishing : s.composer.publish}
          </button>
        </div>
        {error && (
          <p role="alert" className="cmt__error">
            {error}
          </p>
        )}
      </div>
    </form>
  )
}

import { useEffect, useRef, useState, type CSSProperties } from 'react'

import { COMMENT_MAX_CHARS } from '@/lib/comments/rules'

import { OptionsMenu } from '../OptionsMenu'
import { CommentHead } from './CommentHead'
import { fullDate, menuOptions, relativeTime } from './logic'
import { commentStrings as s } from './strings'
import type { CommentEntry, PublicComment } from './types'

type CommentProps = {
  entry: CommentEntry
  signedIn: boolean
  now: number
  leaving: boolean
  onEdit: (id: string, body: string) => Promise<string | null>
  onDelete: (id: string) => Promise<string | null>
  onReport: (comment: PublicComment, opener: HTMLElement | null) => void
}

/** Un comentario del hilo: se lee, se edita o se borra aquí mismo, y el menú «…» lo reporta. */
export function CommentItem({
  entry,
  signedIn,
  now,
  leaving,
  onEdit,
  onDelete,
  onReport,
}: CommentProps) {
  const { c } = entry
  const [mode, setMode] = useState<'view' | 'edit' | 'delete'>('view')
  const [draft, setDraft] = useState(c.body)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const field = useRef<HTMLTextAreaElement>(null)
  const cancelDelete = useRef<HTMLButtonElement>(null)
  const label = `cmt-body-${c.id}`

  // Si se cerró desde aquí: al pintar el comentario por primera vez el foco no se mueve.
  const returning = useRef(false)

  // Sincroniza con el foco del DOM: lo lleva al campo de edición o a «Cancelar» de la
  // confirmación al abrirse y, al cerrarlos, al «…» del comentario, que es de donde se abrió.
  useEffect(() => {
    if (mode === 'edit') field.current?.focus()
    if (mode === 'delete') cancelDelete.current?.focus()
    if (mode === 'view' && returning.current) {
      returning.current = false
      document.getElementById(`cmt-menu-${c.id}`)?.focus()
    }
  }, [mode, c.id])

  const back = () => {
    returning.current = true
    setMode('view')
    setError('')
  }

  const save = async () => {
    if (!draft.trim()) return setError(s.errors.empty)
    setBusy(true)
    const failed = await onEdit(c.id, draft)
    setBusy(false)
    if (failed) setError(failed)
    else back()
  }

  const remove = async () => {
    setBusy(true)
    const failed = await onDelete(c.id)
    if (failed) {
      setBusy(false)
      setError(failed)
    }
  }

  const options = menuOptions(c, now, signedIn)

  return (
    <li
      className="cmt"
      data-leaving={leaving ? '' : undefined}
      style={{ '--i': Math.min(entry.i, 5) } as CSSProperties}
    >
      <div className="cmt__in">
        <CommentHead author={c.author} />
        <div className="cmt__main">
          <p className="cmt__head">
            <span className="cmt__name">
              {c.author.name}
              {c.mine && signedIn ? s.you : ''}
            </span>
            <span className="cmt__meta">
              <time dateTime={c.createdAt} title={fullDate(c.createdAt)}>
                {relativeTime(c.createdAt, now)}
              </time>
              {c.editedAt ? s.edited : ''}
            </span>
          </p>
          {mode === 'edit' ? (
            <div className="cmt__edit">
              <label className="cmt-sr" htmlFor={label}>
                {s.edit.label}
              </label>
              <textarea
                id={label}
                ref={field}
                className="cmt-input"
                maxLength={COMMENT_MAX_CHARS}
                value={draft}
                onChange={(event) => setDraft(event.target.value)}
              />
              {error && (
                <p role="alert" className="cmt__error">
                  {error}
                </p>
              )}
              <div className="cmt__acts">
                <button type="button" className="cmt-btn" data-tone="ghost" onClick={back}>
                  {s.edit.cancel}
                </button>
                <button
                  type="button"
                  className="cmt-btn"
                  data-tone="primary"
                  disabled={busy || !draft.trim()}
                  onClick={save}
                >
                  {busy ? s.edit.saving : s.edit.save}
                </button>
              </div>
            </div>
          ) : (
            <p className="cmt__body">{c.body}</p>
          )}
          {mode === 'delete' && (
            <div className="cmt__confirm" role="group" aria-label={s.confirmDelete.text}>
              <p>{s.confirmDelete.text}</p>
              {error && (
                <p role="alert" className="cmt__error">
                  {error}
                </p>
              )}
              <div className="cmt__acts">
                <button
                  type="button"
                  ref={cancelDelete}
                  className="cmt-btn"
                  data-tone="ghost"
                  onClick={back}
                >
                  {s.edit.cancel}
                </button>
                <button
                  type="button"
                  className="cmt-btn"
                  data-tone="danger"
                  disabled={busy}
                  onClick={remove}
                >
                  {s.confirmDelete.yes}
                </button>
              </div>
            </div>
          )}
        </div>
        {mode === 'view' ? (
          <OptionsMenu
            prefix="cmt"
            id={c.id}
            label={s.menu.open(c.author.name)}
            options={options}
            onPick={(pick, opener) => {
              if (pick === 'edit') {
                setDraft(c.body)
                setMode('edit')
              }
              if (pick === 'delete') setMode('delete')
              if (pick === 'report') onReport(c, opener)
            }}
          />
        ) : (
          <span />
        )}
      </div>
    </li>
  )
}

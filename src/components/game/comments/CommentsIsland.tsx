'use client'

// La isla de comentarios de una guía de misión (DESIGN.md, Quest comments). La guía sigue
// siendo ISR; esto lo carga PageEnhancements con `import()` cuando el lector se acerca a la
// sección y lo pinta con un portal. React y fetch, sin librerías, y nada de src/components/ui/
// ni de react-dom/client: las guías viven cerca del presupuesto de 155 KB de JavaScript.
import { useCallback, useEffect, useId, useRef, useState, type CSSProperties } from 'react'

import { COMMENT_MAX_CHARS, REPORT_REASONS, type ReportReason } from '@/lib/comments/rules'
import type { CommentAuthor, PublicComment } from './types'
import { entrarHref } from '@/lib/members/client/next-path'

import { call } from './call'
import {
  counterLabel,
  errorMessage,
  fullDate,
  menuOptions,
  relativeTime,
  reportQuote,
  type CommentAction,
  type MenuOption,
} from './logic'
import { commentStrings as s } from './strings'
import { isMember, requestThread } from './thread'

import './comments.css'

type Author = CommentAuthor
type Viewer = { signedIn: false } | { signedIn: true; canWrite: boolean; author: Author }
type Page = { comments: PublicComment[]; next: string | null; viewer: Viewer }
/** `i` es el sitio del comentario en su tanda: escalona la entrada, hasta seis. */
type Entry = { c: PublicComment; i: number }
type ReportRequest = { comment: PublicComment; opener: HTMLElement | null; key: number }

const LEAVE_MS = 320
const STATUS_MS = 4000
const CLOCK_MS = 30_000

/** La hora de ahora, al minuto: las edades y la ventana de 15 minutos se mueven solas. */
function useNow(): number {
  const [now, setNow] = useState(() => Date.now())
  // Sincroniza con el reloj del sistema: un intervalo que avanza la hora cada minuto.
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), CLOCK_MS)
    return () => clearInterval(timer)
  }, [])
  return now
}

function Head({ author }: { author: Author }) {
  return (
    <span className="cmt-head" aria-hidden="true">
      {author.head ? (
        // La cabeza ya es un webp pequeño del sitio: next/image sumaría código a la guía.
        // eslint-disable-next-line @next/next/no-img-element
        <img src={author.head} alt="" width={64} height={64} loading="lazy" decoding="async" />
      ) : (
        <span className="cmt-head__initial">{[...author.name][0]?.toUpperCase()}</span>
      )}
    </span>
  )
}

function DotsIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <g fill="currentColor">
        <circle cx="5" cy="12" r="2" />
        <circle cx="12" cy="12" r="2" />
        <circle cx="19" cy="12" r="2" />
      </g>
    </svg>
  )
}

/** El «…» de un comentario: un menú que se cierra con Esc, un clic fuera o al salir el foco. */
function CommentMenu({
  id,
  name,
  options,
  onPick,
}: {
  id: string
  name: string
  options: MenuOption[]
  onPick: (option: MenuOption['id'], opener: HTMLElement | null) => void
}) {
  const [open, setOpen] = useState(false)
  const root = useRef<HTMLDivElement>(null)
  const button = useRef<HTMLButtonElement>(null)
  const items = () => [
    ...(root.current?.querySelectorAll<HTMLButtonElement>('[role="menuitem"]:not(:disabled)') ??
      []),
  ]

  // Sincroniza con el DOM: lleva el foco al menú abierto, lo deja entero a la vista (cerca del
  // borde de abajo, el foco solo traía la primera opción) y lo cierra al pulsar fuera.
  useEffect(() => {
    if (!open) return
    items()[0]?.focus({ preventScroll: true })
    root.current?.querySelector('[role="menu"]')?.scrollIntoView({ block: 'nearest' })
    const away = (event: PointerEvent) => {
      if (!root.current?.contains(event.target as Node)) setOpen(false)
    }
    document.addEventListener('pointerdown', away)
    return () => document.removeEventListener('pointerdown', away)
  }, [open])

  if (options.length === 0) return <span />

  const onKeyDown = (event: React.KeyboardEvent) => {
    if (event.key === 'Escape') {
      if (!open) return
      event.stopPropagation()
      setOpen(false)
      button.current?.focus()
      return
    }
    if (!open || !['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) return
    event.preventDefault()
    const all = items()
    const at = all.indexOf(document.activeElement as HTMLButtonElement)
    const next =
      event.key === 'Home'
        ? 0
        : event.key === 'End'
          ? all.length - 1
          : (at + (event.key === 'ArrowDown' ? 1 : -1) + all.length) % all.length
    all[next]?.focus()
  }

  return (
    <div
      className="cmt-menu"
      ref={root}
      data-open={open ? '' : undefined}
      onKeyDown={onKeyDown}
      onBlur={(event) => {
        const to = event.relatedTarget
        if (open && !(to instanceof Node && root.current?.contains(to))) setOpen(false)
      }}
    >
      <button
        type="button"
        id={`cmt-menu-${id}`}
        ref={button}
        className="cmt-menu__btn"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={s.menu.open(name)}
        onClick={() => setOpen(!open)}
      >
        <DotsIcon />
      </button>
      {/* Cerrado sigue en el DOM, con visibility: hidden, para verlo salir (DESIGN.md, Motion). */}
      <ul className="cmt-menu__list" role="menu" aria-label={s.menu.open(name)}>
        {options.map((option) => (
          <li key={option.id} role="none">
            <button
              type="button"
              role="menuitem"
              disabled={option.disabled}
              data-danger={option.danger ? '' : undefined}
              tabIndex={-1}
              onClick={() => {
                setOpen(false)
                onPick(option.id, button.current)
              }}
            >
              {option.label}
            </button>
          </li>
        ))}
      </ul>
    </div>
  )
}

type CommentProps = {
  entry: Entry
  signedIn: boolean
  now: number
  leaving: boolean
  onEdit: (id: string, body: string) => Promise<string | null>
  onDelete: (id: string) => Promise<string | null>
  onReport: (comment: PublicComment, opener: HTMLElement | null) => void
}

function CommentItem({ entry, signedIn, now, leaving, onEdit, onDelete, onReport }: CommentProps) {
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
        <Head author={c.author} />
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
          <CommentMenu
            id={c.id}
            name={c.author.name}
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

/** El diálogo de reportar: un `<dialog>` nativo, con el motivo en radios. */
function ReportForm({
  comment,
  titleId,
  close,
  onSent,
}: {
  comment: PublicComment
  titleId: string
  close: () => void
  onSent: (id: string) => void
}) {
  const [reason, setReason] = useState<ReportReason | ''>('')
  const [sending, setSending] = useState(false)
  const [error, setError] = useState('')

  const send = async (event: React.FormEvent) => {
    event.preventDefault()
    if (!reason) return
    setSending(true)
    setError('')
    const r = await call(`/api/comentarios/${comment.id}/reporte`, {
      method: 'POST',
      body: { reason },
    })
    setSending(false)
    if (r.status === 204) {
      onSent(comment.id)
      close()
    } else setError(errorMessage('report', r.status, r.data?.error).text)
  }

  return (
    <form onSubmit={send} aria-labelledby={titleId}>
      <h3 id={titleId} className="cmt-report__title">
        {s.report.title}
      </h3>
      <p className="cmt-report__who">{reportQuote(comment)}</p>
      <fieldset className="cmt-report__why">
        <legend className="cmt-sr">{s.report.reason}</legend>
        {REPORT_REASONS.map((value) => (
          <label key={value}>
            <input
              type="radio"
              name="reason"
              value={value}
              checked={reason === value}
              onChange={() => setReason(value)}
            />
            {s.report.reasons[value]}
          </label>
        ))}
      </fieldset>
      <p className="cmt-report__hint">{s.report.hint}</p>
      {error && (
        <p role="alert" className="cmt__error">
          {error}
        </p>
      )}
      <div className="cmt__acts">
        <button type="button" className="cmt-btn" data-tone="ghost" onClick={close}>
          {s.report.cancel}
        </button>
        <button type="submit" className="cmt-btn" data-tone="primary" disabled={!reason || sending}>
          {sending ? s.report.sending : s.report.send}
        </button>
      </div>
    </form>
  )
}

function Composer({
  author,
  onPost,
}: {
  author: Author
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
    <form className="cmt-compose" onSubmit={submit} noValidate>
      <Head author={author} />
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

export function CommentsIsland({ guideId }: { guideId: number }) {
  const [entries, setEntries] = useState<Entry[]>([])
  const [viewer, setViewer] = useState<Viewer | null>(null)
  const [next, setNext] = useState<string | null>(null)
  const [state, setState] = useState<'loading' | 'ready' | 'error'>('loading')
  const [more, setMore] = useState(false)
  // Se leen los comentarios públicos porque falló lo del miembro (requestThread).
  const [unsure, setUnsure] = useState(false)
  const [checking, setChecking] = useState(false)
  const [leaving, setLeaving] = useState<ReadonlySet<string>>(new Set())
  const [request, setRequest] = useState<ReportRequest | null>(null)
  const [status, setStatus] = useState('')
  const now = useNow()
  const list = useRef<HTMLOListElement>(null)
  const dialog = useRef<HTMLDialogElement>(null)
  const reportTitle = useId()
  const statusTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const opened = useRef(0)
  // Si se acaba de pulsar un «Reintentar».
  const retried = useRef(false)
  // Si se lee como miembro; null mientras no se sabe, y cada página vuelve a preguntar.
  const member = useRef<boolean | null>(null)

  const say = useCallback((text: string) => {
    setStatus(text)
    clearTimeout(statusTimer.current)
    statusTimer.current = setTimeout(() => setStatus(''), STATUS_MS)
  }, [])
  // Sincroniza con el temporizador del aviso: lo cancela al desmontar la isla.
  useEffect(() => () => clearTimeout(statusTimer.current), [])

  const load = useCallback(
    // `publicly`: tras una primera página pública por un fallo, las siguientes también.
    async (before?: string, publicly = false) => {
      if (!publicly) member.current ??= await isMember()
      const thread = await requestThread(
        guideId,
        publicly ? false : member.current,
        call<Page>,
        before,
      )
      if (!publicly) member.current = thread.member
      const r = thread.response
      if (r.status !== 200 || !r.data) return false
      const page = r.data
      if (!publicly) {
        setUnsure(thread.unsure)
        setViewer(thread.unsure ? null : page.viewer)
      }
      setNext(page.next)
      setEntries((current) => {
        if (before === undefined) return page.comments.map((c, i) => ({ c, i }))
        const known = new Set(current.map((e) => e.c.id))
        const fresh = page.comments.filter((c) => !known.has(c.id))
        return [...current, ...fresh.map((c, i) => ({ c, i }))]
      })
      return thread.unsure ? 'unsure' : 'known'
    },
    [guideId],
  )

  const first = useCallback(async () => {
    setState('loading')
    setState((await load()) ? 'ready' : 'error')
  }, [load])

  useEffect(() => {
    // Sincroniza con la red: pide la primera página del hilo al montar.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void first()
  }, [first])

  const retryAll = () => {
    retried.current = true
    void first()
  }

  // «Reintentar» solo lo del miembro: lo que ya se lee sigue a la vista mientras tanto.
  const recheck = async () => {
    retried.current = true
    setChecking(true)
    const read = await load()
    setChecking(false)
    if (!read) say(s.errors.load)
    else if (read === 'unsure') say(s.errors.account)
  }
  // El botón ya no está si acertó: el foco pasa a la lista en vez de perderse.
  useEffect(() => {
    if (!checking && state === 'ready' && !unsure && retried.current) list.current?.focus()
    if (!checking && state !== 'loading') retried.current = false
  }, [checking, state, unsure])

  const showMore = async () => {
    if (!next) return
    setMore(true)
    const ok = await load(next, unsure)
    setMore(false)
    if (!ok) say(s.errors.load)
  }

  const update = (id: string, patch: Partial<PublicComment>) =>
    setEntries((current) =>
      current.map((e) => (e.c.id === id ? { ...e, c: { ...e.c, ...patch } } : e)),
    )

  // Sale con una transición (el CSS pliega la fila) y se quita cuando acaba.
  const drop = (id: string) => {
    setLeaving((current) => new Set(current).add(id))
    setTimeout(() => {
      setEntries((current) => current.filter((e) => e.c.id !== id))
      setLeaving((current) => {
        const rest = new Set(current)
        rest.delete(id)
        return rest
      })
      list.current?.focus()
    }, LEAVE_MS)
  }

  const post = async (body: string): Promise<string | null> => {
    const r = await call<{ comment: PublicComment }>('/api/comentarios', {
      method: 'POST',
      body: { guideId, body },
    })
    if (r.status === 201 && r.data?.comment) {
      const comment = r.data.comment
      setEntries((current) => [{ c: comment, i: 0 }, ...current])
      say(s.published)
      return null
    }
    const failed = errorMessage('post', r.status, r.data?.error)
    if (failed.blocked) {
      setViewer((v) => (v?.signedIn ? { ...v, canWrite: false } : v))
      return null
    }
    return failed.text
  }

  const edit = async (id: string, body: string): Promise<string | null> => {
    const r = await call<{ comment: { body: string; editedAt: string | null } }>(
      `/api/comentarios/${id}`,
      { method: 'PATCH', body: { body } },
    )
    if (r.status === 200 && r.data?.comment) {
      update(id, { body: r.data.comment.body, editedAt: r.data.comment.editedAt, editable: false })
      return null
    }
    const failed = errorMessage('edit' satisfies CommentAction, r.status, r.data?.error)
    if (r.status === 409) update(id, { editable: false })
    if (r.status === 404) drop(id)
    return failed.text
  }

  const remove = async (id: string): Promise<string | null> => {
    const r = await call(`/api/comentarios/${id}`, { method: 'DELETE' })
    if (r.status === 204 || r.status === 404) {
      drop(id)
      say(s.deleted)
      return null
    }
    return errorMessage('delete', r.status, r.data?.error).text
  }

  // El diálogo se abre con showModal() al pedir un reporte; el contenido sigue ahí mientras
  // se cierra, para verlo salir.
  useEffect(() => {
    if (request && !dialog.current?.open) dialog.current?.showModal()
  }, [request])

  const signedIn = viewer?.signedIn === true
  const entrar = () => entrarHref(`${location.pathname}${location.search}#comentarios`)

  return (
    <div className="cmts-island" aria-busy={state === 'loading' || checking}>
      {unsure && (
        <div className="cmt-gate" role="alert">
          <p>{s.errors.account}</p>
          <button
            type="button"
            className="cmt-btn"
            data-tone="primary"
            aria-disabled={checking}
            onClick={() => !checking && void recheck()}
          >
            {checking ? s.loadingMore : s.retry}
          </button>
        </div>
      )}
      {viewer && !viewer.signedIn && (
        <div className="cmt-gate">
          <p>
            <strong>{s.gate.lead}</strong>
            {s.gate.rest}
          </p>
          <a className="cmt-btn" data-tone="primary" href={entrar()}>
            {s.gate.enter}
          </a>
        </div>
      )}
      {viewer?.signedIn && viewer.canWrite && <Composer author={viewer.author} onPost={post} />}
      {viewer?.signedIn && !viewer.canWrite && (
        <p className="cmt-gate cmt-gate--note">{s.blocked}</p>
      )}

      {state === 'loading' && <p className="cmt-note">{s.loading}</p>}
      {state === 'error' && (
        <div className="cmt-gate" role="alert">
          <p>{s.errors.load}</p>
          <button type="button" className="cmt-btn" data-tone="primary" onClick={retryAll}>
            {s.retry}
          </button>
        </div>
      )}
      {state === 'ready' && (
        <>
          <ol className="cmt-list" ref={list} tabIndex={-1} aria-label={s.list}>
            {entries.map((entry) => (
              <CommentItem
                key={entry.c.id}
                entry={entry}
                signedIn={signedIn}
                now={now}
                leaving={leaving.has(entry.c.id)}
                onEdit={edit}
                onDelete={remove}
                onReport={(comment, opener) =>
                  setRequest({ comment, opener, key: ++opened.current })
                }
              />
            ))}
          </ol>
          {entries.length === 0 && <p className="cmt-note">{s.empty}</p>}
          {next && (
            <button
              type="button"
              className="cmt-btn cmt-more"
              data-tone="ghost"
              disabled={more}
              onClick={showMore}
            >
              {more ? s.loadingMore : s.more}
            </button>
          )}
        </>
      )}

      <dialog
        ref={dialog}
        className="cmt-report"
        aria-labelledby={reportTitle}
        onClick={(event) => {
          if (event.target === event.currentTarget) dialog.current?.close()
        }}
        onClose={() => {
          const opener = request?.opener
          if (opener?.isConnected) opener.focus()
        }}
      >
        {request && (
          <ReportForm
            key={request.key}
            comment={request.comment}
            titleId={reportTitle}
            close={() => dialog.current?.close()}
            onSent={(id) => {
              update(id, { reported: true })
              say(s.report.thanks)
            }}
          />
        )}
      </dialog>

      <p role="status" className="toast" data-visible={status ? '' : undefined}>
        {status}
      </p>
    </div>
  )
}

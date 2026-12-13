'use client'

import Link from 'next/link'
import { useEffect, useRef, useState } from 'react'

import {
  actionsFor,
  applyAction,
  flagText,
  withoutLeft,
  type QueueAction,
  type QueueItem,
} from '@/lib/admin/comments-queue'
import type { ModerationTab } from '@/lib/comments/store'
import { panelStrings } from '@/lib/admin/strings'

import { blockMemberAction, moderateCommentAction, unblockMemberAction } from './actions'

const t = panelStrings.comments

/** Lo que dura la animación de salida; el CSS (src/app/(payload)/_panel-comments.scss) usa el mismo tiempo. */
const LEAVE_MS = 260

const BUTTON: Record<QueueAction, string> = {
  hide: 'btn--style-primary',
  show: 'btn--style-primary',
  keep: 'btn--style-secondary',
  delete: 'btn--style-secondary ta-comments__danger',
  block: 'btn--style-secondary',
  unblock: 'btn--style-secondary',
}

// Lo que pide confirmación antes de llamar al servidor, y su texto.
const CONFIRMS = new Set<QueueAction>(['delete', 'block', 'unblock'])
const confirmText = (action: QueueAction, item: QueueItem) =>
  action === 'block'
    ? t.confirmBlock(item.authorName)
    : action === 'unblock'
      ? t.confirmUnblock(item.authorName)
      : t.confirmDelete

/**
 * La lista de la cola. Cada botón llama a una acción de servidor; si sale bien, la fila sale
 * con una animación (o cambia en su sitio si sigue en la pestaña) y se anuncia el resultado.
 * Con «reducir movimiento», sale sin animar.
 */
export function CommentsQueue({
  initialItems,
  tab,
  adminRoute,
}: {
  initialItems: QueueItem[]
  tab: ModerationTab
  adminRoute: string
}) {
  const [items, setItems] = useState(initialItems)
  const [leaving, setLeaving] = useState<ReadonlySet<string>>(new Set())
  const [busy, setBusy] = useState<string | null>(null)
  const [message, setMessage] = useState('')
  const [failed, setFailed] = useState(false)
  const statusRef = useRef<HTMLParagraphElement>(null)
  // Borrar, bloquear y desbloquear piden confirmación en un <dialog> (DESIGN.md, Dialog: nunca confirm()).
  const [confirming, setConfirming] = useState<{ item: QueueItem; action: QueueAction } | null>(
    null,
  )
  const dialog = useRef<HTMLDialogElement>(null)
  const opener = useRef<HTMLElement | null>(null)

  // Sincroniza con el <dialog> nativo: showModal() al pedir una confirmación.
  useEffect(() => {
    if (confirming && !dialog.current?.open) dialog.current?.showModal()
  }, [confirming])
  const timers = useRef<number[]>([])

  // Sincroniza con los temporizadores del navegador: los cancela al desmontar la cola.
  useEffect(() => {
    const pending = timers.current
    return () => pending.forEach((timer) => window.clearTimeout(timer))
  }, [])

  const settle = (left: string[], focusOn: string | null) => {
    setItems((current) => withoutLeft(current, left))
    setLeaving((current) => new Set([...current].filter((id) => !left.includes(id))))
    // La fila con el foco ya no está: el foco pasa al aviso, que la lista anuncia.
    if (focusOn) statusRef.current?.focus()
  }

  function ask(item: QueueItem, action: QueueAction, button: HTMLElement) {
    if (!CONFIRMS.has(action)) return void run(item, action)
    opener.current = button
    setConfirming({ item, action })
  }

  function closeDialog(confirmed: boolean) {
    const pending = confirming
    dialog.current?.close()
    setConfirming(null)
    if (confirmed && pending) void run(pending.item, pending.action)
    else opener.current?.focus()
  }

  async function run(item: QueueItem, action: QueueAction) {
    setBusy(item.id)
    const result =
      action === 'block'
        ? await blockMemberAction({ memberId: item.memberId })
        : action === 'unblock'
          ? await unblockMemberAction({ memberId: item.memberId })
          : await moderateCommentAction({ commentId: item.id, action })
    setBusy(null)
    if (!result.ok) {
      setFailed(true)
      setMessage(t.errors[result.error])
      return
    }
    setFailed(false)
    setMessage(
      action === 'block' || action === 'unblock' ? t.done[action](item.authorName) : t.done[action],
    )
    // La lista cambia sobre la actual, no sobre la de cuando se pulsó: otra acción pudo acabar
    // antes y su cambio no se deshace. `left` sale de esa misma foto: solo dice qué filas salen.
    const next = applyAction(items, tab, item.id, action)
    setItems((current) => applyAction(current, tab, item.id, action).items)
    if (next.left.length === 0) return
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    if (reduced) return settle(next.left, item.id)
    setLeaving((current) => new Set([...current, ...next.left]))
    timers.current.push(window.setTimeout(() => settle(next.left, item.id), LEAVE_MS))
  }

  const live = items.filter((item) => !leaving.has(item.id))
  const label = (action: QueueAction, item: QueueItem) =>
    action === 'block' || action === 'unblock'
      ? t.actions[action](item.authorName)
      : t.actions[action]

  return (
    <>
      <p
        ref={statusRef}
        className={`ta-comments__status${failed ? ' is-error' : ''}`}
        role={failed ? 'alert' : 'status'}
        tabIndex={-1}
      >
        {message}
      </p>
      {live.length === 0 && <p className="ta-comments__empty">{t.empty}</p>}
      <ul className="ta-comments__list" aria-label={t.listLabel}>
        {items.map((item) => {
          const flags = flagText(item)
          return (
            <li
              key={item.id}
              className="ta-comments__item"
              data-leaving={leaving.has(item.id) ? 'true' : undefined}
              inert={leaving.has(item.id) || undefined}
            >
              <div className="ta-comments__card">
                <div className="ta-comments__top">
                  <span className="ta-comments__who">
                    {item.authorHead && (
                      // eslint-disable-next-line @next/next/no-img-element -- una cabeza de clase del juego, 32 px
                      <img src={item.authorHead} alt="" width={32} height={32} />
                    )}
                    {item.authorName}
                    {item.authorBlocked && (
                      <span className="ta-comments__blocked">{t.blocked}</span>
                    )}
                  </span>
                  <span className="ta-comments__where">
                    {t.in}{' '}
                    {item.guideTitle ? (
                      <Link
                        href={`${adminRoute}/collections/quest-guides/${item.guideId}`}
                        prefetch={false}
                      >
                        {item.guideTitle}
                      </Link>
                    ) : (
                      `#${item.guideId}`
                    )}{' '}
                    · {item.when}
                  </span>
                  {flags && <span className="ta-comments__flags">{flags}</span>}
                </div>
                <p className="ta-comments__body">{item.body}</p>
                <div className="ta-comments__acts">
                  {actionsFor(item).map((action) => (
                    <button
                      key={action}
                      type="button"
                      className={`btn btn--size-small ${BUTTON[action]}`}
                      disabled={busy === item.id}
                      onClick={(event) => ask(item, action, event.currentTarget)}
                    >
                      {label(action, item)}
                    </button>
                  ))}
                </div>
              </div>
            </li>
          )
        })}
      </ul>
      <dialog
        ref={dialog}
        className="ta-comments__dialog"
        aria-labelledby="ta-comments-confirm"
        onCancel={(event) => {
          event.preventDefault()
          closeDialog(false)
        }}
      >
        <p id="ta-comments-confirm" className="ta-comments__dialog-text">
          {confirming ? confirmText(confirming.action, confirming.item) : ''}
        </p>
        <div className="ta-comments__dialog-acts">
          <button
            type="button"
            className="btn btn--size-small btn--style-secondary"
            onClick={() => closeDialog(false)}
          >
            {t.cancel}
          </button>
          <button
            type="button"
            className={`btn btn--size-small btn--style-primary${
              confirming?.action === 'unblock' ? '' : ' ta-comments__danger'
            }`}
            onClick={() => closeDialog(true)}
          >
            {confirming ? label(confirming.action, confirming.item) : ''}
          </button>
        </div>
      </dialog>
    </>
  )
}

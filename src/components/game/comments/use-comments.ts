import { useCallback, useEffect, useRef, useState } from 'react'

import { showToast } from '@/components/ui/toast'

import { call } from './call'
import { errorMessage, type CommentAction } from './logic'
import { commentStrings as s } from './strings'
import { isMember, requestThread } from './thread'
import type { CommentEntry, CommentViewer, PublicComment } from './types'

type Page = { comments: PublicComment[]; next: string | null; viewer: CommentViewer }

const LEAVE_MS = 320

/**
 * El hilo de una guía: lo que se lee, quién lo lee y lo que se puede hacer con él. `list` va en la
 * lista que se pinta: recibe el foco cuando lo que lo tenía desaparece.
 */
export function useComments(guideId: number) {
  const [entries, setEntries] = useState<CommentEntry[]>([])
  const [viewer, setViewer] = useState<CommentViewer | null>(null)
  const [next, setNext] = useState<string | null>(null)
  const [state, setState] = useState<'loading' | 'ready' | 'error'>('loading')
  const [more, setMore] = useState(false)
  // Se leen los comentarios públicos porque falló lo del miembro (requestThread).
  const [unsure, setUnsure] = useState(false)
  const [checking, setChecking] = useState(false)
  const [leaving, setLeaving] = useState<ReadonlySet<string>>(new Set())
  const list = useRef<HTMLOListElement>(null)
  // Si se acaba de pulsar un «Reintentar».
  const retried = useRef(false)
  // Si se lee como miembro; null mientras no se sabe, y cada página vuelve a preguntar.
  const member = useRef<boolean | null>(null)

  const load = useCallback(
    // `publicly`: tras una primera página pública por un fallo, las siguientes también.
    async (before?: string, publicly = false) => {
      if (!publicly) member.current ??= await isMember()
      const thread = await requestThread(
        guideId,
        publicly ? false : member.current,
        (url, cache) => call<Page>(url, undefined, cache),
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
    if (!read) showToast(s.errors.load)
    else if (read === 'unsure') showToast(s.errors.account)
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
    if (!ok) showToast(s.errors.load)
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
      showToast(s.published)
      return null
    }
    // Se quedó sin personaje desde que abrió la guía: sale el aviso para crearlo.
    if (r.status === 409 && r.data?.error === 'character_required') {
      setViewer((v) => (v?.signedIn ? { ...v, author: null } : v))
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
      showToast(s.deleted)
      return null
    }
    return errorMessage('delete', r.status, r.data?.error).text
  }

  const reported = (id: string) => update(id, { reported: true })

  return {
    list,
    entries,
    viewer,
    state,
    unsure,
    checking,
    leaving,
    more,
    hasMore: next !== null,
    retryAll,
    recheck,
    showMore,
    post,
    edit,
    remove,
    reported,
  }
}

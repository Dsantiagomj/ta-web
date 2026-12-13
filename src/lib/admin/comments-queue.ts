import type { ModerationAction, ModerationTab } from '@/lib/comments/store'

import { panelStrings } from './strings'

// La cola de moderación de los comentarios (CMT-4): lo que enseña cada fila, qué botones lleva y
// cómo queda la lista tras una acción. Funciones puras, sin la base: las usa la vista del
// servidor y la lista del navegador (src/components/admin/comments).

const t = panelStrings.comments

export type QueueItem = {
  id: string
  memberId: string
  authorName: string
  /** La cabeza de su clase, o `null` si no tiene personaje. */
  authorHead: string | null
  guideId: number
  /** El título de la guía, o `null` si ya no existe. */
  guideTitle: string | null
  body: string
  /** Hace cuánto, ya en palabras (se calcula en el servidor). */
  when: string
  status: 'published' | 'hidden'
  hiddenBy: 'reports' | 'moderator' | 'block' | null
  /** Reportes que cuentan (los de después del último «Está bien, dejarlo»). */
  reports: number
  reasons: Partial<Record<keyof typeof t.reasons, number>>
  authorBlocked: boolean
}

export type QueueAction = ModerationAction | 'block' | 'unblock'

const REASON_ORDER = ['spam', 'offensive', 'other'] as const

/** «3 reportes · Spam o publicidad · oculto solo», «Oculto», «Oculto por bloqueo» o nada. */
export function flagText(item: QueueItem): string {
  if (item.reports > 0) {
    const reasons = REASON_ORDER.filter((reason) => item.reasons[reason]).map((r) => t.reasons[r])
    const count = item.reports === 1 ? t.reportOne : t.reports(item.reports)
    const text = [count, reasons.join(', ')].filter(Boolean).join(' · ')
    if (item.hiddenBy === 'reports') return `${text} · ${t.autoHidden}`
    if (item.hiddenBy === 'block') return `${text} · ${t.hiddenByBlock.toLowerCase()}`
    return text
  }
  if (item.status !== 'hidden') return ''
  return item.hiddenBy === 'block' ? t.hiddenByBlock : t.hidden
}

/**
 * Los botones de una fila, en orden. Con el autor bloqueado, «Desbloquear» ocupa el sitio de
 * «Bloquear» y no hay «Volver a mostrar»: el servidor no enseña nada suyo mientras dure.
 */
export function actionsFor(item: QueueItem): QueueAction[] {
  const actions: QueueAction[] = []
  if (item.status === 'hidden') {
    if (!item.authorBlocked) actions.push('show')
  } else {
    actions.push('hide')
    if (item.reports > 0) actions.push('keep')
  }
  actions.push('delete')
  actions.push(item.authorBlocked ? 'unblock' : 'block')
  return actions
}

/** Si un comentario sale en una pestaña: lo mismo que pregunta la base (listModeration). */
const inTab = (tab: ModerationTab, item: QueueItem) =>
  tab === 'all' ||
  (tab === 'hidden' && item.status === 'hidden') ||
  (tab === 'reported' &&
    (item.reports > 0 || (item.status === 'hidden' && item.hiddenBy === 'reports')))

const afterAction = (item: QueueItem, action: QueueAction): QueueItem => {
  switch (action) {
    case 'hide':
      return { ...item, status: 'hidden', hiddenBy: 'moderator', reports: 0, reasons: {} }
    case 'show':
      return { ...item, status: 'published', hiddenBy: null, reports: 0, reasons: {} }
    case 'keep':
      return { ...item, reports: 0, reasons: {} }
    case 'block':
      return {
        ...item,
        authorBlocked: true,
        ...(item.status === 'published' ? { status: 'hidden', hiddenBy: 'block' } : {}),
      } as QueueItem
    case 'unblock':
      return {
        ...item,
        authorBlocked: false,
        ...(item.hiddenBy === 'block' ? { status: 'published', hiddenBy: null } : {}),
      } as QueueItem
    default:
      return item
  }
}

/**
 * Cómo queda la lista de una pestaña tras una acción que ya hizo el servidor. Lo que deja de
 * pertenecer a la pestaña va en `left`: sigue en `items` para que la lista lo anime al irse, y
 * luego se quita con `withoutLeft`. Lo demás cambia en su sitio. Bloquear y desbloquear tocan
 * todos los comentarios de esa persona.
 */
export function applyAction(
  items: QueueItem[],
  tab: ModerationTab,
  id: string,
  action: QueueAction,
): { items: QueueItem[]; left: string[] } {
  const target = items.find((item) => item.id === id)
  if (!target) return { items, left: [] }
  if (action === 'delete') return { items, left: [id] }
  const touched = (item: QueueItem) =>
    action === 'block' || action === 'unblock' ? item.memberId === target.memberId : item.id === id
  const next = items.map((item) => (touched(item) ? afterAction(item, action) : item))
  const left = next.filter((item) => touched(item) && !inTab(tab, item)).map((item) => item.id)
  return { items: next, left }
}

/** La lista sin lo que ya se fue. */
export const withoutLeft = (items: QueueItem[], left: string[]): QueueItem[] =>
  items.filter((item) => !left.includes(item.id))

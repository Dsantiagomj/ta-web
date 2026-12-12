// La lógica de la isla de comentarios, sin React ni red: se prueba sola
// (tests/unit/comments-island-logic.test.ts). Solo importa las reglas sin base de datos.
import { COMMENT_MAX_CHARS, EDIT_WINDOW_MS } from '@/lib/comments/rules'
import type { PublicComment } from './types'

import { commentStrings as s } from './strings'

const MINUTE = 60_000
const HOUR = 60 * MINUTE
const DAY = 24 * HOUR

/** «hace 2 horas», con «ahora» por debajo del minuto (y para un reloj adelantado). */
export function relativeTime(iso: string, now: number): string {
  const elapsed = now - Date.parse(iso)
  if (!(elapsed >= MINUTE)) return s.now
  const rtf = new Intl.RelativeTimeFormat(s.locale, { numeric: 'always' })
  if (elapsed < HOUR) return rtf.format(-Math.floor(elapsed / MINUTE), 'minute')
  if (elapsed < DAY) return rtf.format(-Math.floor(elapsed / HOUR), 'hour')
  if (elapsed < 7 * DAY) return rtf.format(-Math.floor(elapsed / DAY), 'day')
  if (elapsed < 30 * DAY) return rtf.format(-Math.floor(elapsed / (7 * DAY)), 'week')
  if (elapsed < 365 * DAY) return rtf.format(-Math.floor(elapsed / (30 * DAY)), 'month')
  return rtf.format(-Math.floor(elapsed / (365 * DAY)), 'year')
}

/** La fecha completa, para el `title` del `<time>`. */
export const fullDate = (iso: string): string =>
  new Intl.DateTimeFormat(s.locale, { dateStyle: 'long', timeStyle: 'short' }).format(
    Date.parse(iso),
  )

export type MenuOption = {
  id: 'edit' | 'delete' | 'report' | 'reported'
  label: string
  disabled: boolean
  danger: boolean
}

/** Pasaron los 15 minutos desde que se escribió: el servidor lo rechazaría. */
export const editWindowOpen = (c: PublicComment, now: number): boolean =>
  now - Date.parse(c.createdAt) < EDIT_WINDOW_MS

const option = (
  id: MenuOption['id'],
  label: string,
  extra: Partial<MenuOption> = {},
): MenuOption => ({
  id,
  label,
  disabled: false,
  danger: false,
  ...extra,
})

/** Lo que enseña el menú «…» de un comentario; sin sesión, nada. */
export function menuOptions(c: PublicComment, now: number, signedIn: boolean): MenuOption[] {
  if (!signedIn) return []
  if (c.mine) {
    const edit = c.editable && editWindowOpen(c, now) ? [option('edit', s.menu.edit)] : []
    return [...edit, option('delete', s.menu.delete, { danger: true })]
  }
  return c.reported
    ? [option('reported', s.menu.reported, { disabled: true })]
    : [option('report', s.menu.report)]
}

/** «N caracteres» que quedan, solo pasado el 80 % del límite. */
export function counterLabel(length: number): string | null {
  if (length <= COMMENT_MAX_CHARS * 0.8) return null
  const left = Math.max(0, COMMENT_MAX_CHARS - length)
  return s.remaining(left)
}

export type CommentAction = 'load' | 'post' | 'edit' | 'delete' | 'report'

/** Del código del servidor al mensaje de quien lo lee; `blocked` quita el formulario. */
export function errorMessage(
  action: CommentAction,
  status: number,
  code?: string,
): { text: string; blocked?: true } {
  if (action === 'load') return { text: s.errors.load }
  if (status === 403 && code === 'blocked') return { text: s.blocked, blocked: true }
  if (status === 403 && code === 'own_comment') return { text: s.errors.own }
  if (status === 404 && action !== 'post') return { text: s.errors.gone }
  if (status === 409 && code === 'edit_window_closed') return { text: s.errors.windowClosed }
  if (status === 429) {
    return { text: action === 'report' ? s.errors.reportRateLimited : s.errors.rateLimited }
  }
  return { text: s.errors.send }
}

const QUOTE_CHARS = 70

/** «De Kerrigal: «Si Hupe Esse no te da la misión…»», lo que cita el diálogo de reportar. */
export function reportQuote(c: PublicComment): string {
  const chars = [...c.body]
  const body = chars.length > QUOTE_CHARS ? `${chars.slice(0, QUOTE_CHARS).join('')}…` : c.body
  return s.quote(c.author.name, body)
}

// El aviso de la portada (DESIGN.md, Home: Torre's notice): un texto que Torre escribe en
// «Ajustes del sitio», pestaña Aviso, con un enlace opcional y sus fechas. Sale como un
// bocadillo de Torre sobre su pregunta, mientras está activo y dentro de sus fechas, y quien
// lo cierra no lo vuelve a ver hasta que Torre escribe otro texto.

import { isWebUrl } from './link'
import { siteCopyStrings } from './strings'

const s = siteCopyStrings.settings.notice

// Como asRecord y filled de resolve.ts, que importa este módulo.
const asRecord = (value: unknown): Record<string, unknown> =>
  value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {}
const filled = (value: unknown): value is string => typeof value === 'string' && !!value.trim()

/** La clave de localStorage con el aviso que el visitante cerró (el script del <head> la lee). */
export const NOTICE_CLOSED_KEY = 'ta-web:notice-closed'

/** Lo guardado en el global, ya limpio. */
export interface StoredNotice {
  active: boolean
  text: string
  url: string
  label: string
  startsAt: string | null
  endsAt: string | null
}

/** Lo que pinta la portada. */
export interface HomeNotice {
  /** Cambia con el texto y el enlace: un aviso nuevo vuelve a salir a quien cerró el anterior. */
  id: string
  text: string
  link: { url: string; label: string } | null
  /** Para esconderlo en el navegador al terminar, aunque la página guardada sea de antes. */
  endsAt: string | null
}

const text = (value: unknown) => (filled(value) ? value.trim() : '')

const date = (value: unknown) =>
  typeof value === 'string' && !Number.isNaN(Date.parse(value)) ? value : null

/** Una ruta de la web (/la-fuente) o una dirección completa; //otra.web no es una ruta. */
const isNoticeUrl = (value: string) =>
  (value.startsWith('/') && !value.startsWith('//')) || isWebUrl(value)

export function resolveNotice(stored: unknown): StoredNotice {
  const doc = asRecord(stored)
  return {
    active: doc.active === true,
    text: text(doc.text),
    url: text(doc.url),
    label: text(doc.label),
    startsAt: date(doc.startsAt),
    endsAt: date(doc.endsAt),
  }
}

/** FNV-1a de 32 bits en base 36: corto, estable y solo letras y números. */
function hash(value: string): string {
  let h = 0x811c9dc5
  for (let i = 0; i < value.length; i++) {
    h ^= value.charCodeAt(i)
    h = Math.imul(h, 0x01000193)
  }
  return (h >>> 0).toString(36)
}

/** El aviso que sale ahora, o ninguno. */
export function visibleNotice(notice: StoredNotice, now: Date): HomeNotice | null {
  if (!notice.active || !notice.text) return null
  const time = now.getTime()
  if (notice.startsAt && time < Date.parse(notice.startsAt)) return null
  if (notice.endsAt && time >= Date.parse(notice.endsAt)) return null
  const link =
    notice.url && isNoticeUrl(notice.url)
      ? { url: notice.url, label: notice.label || s.defaultLinkLabel }
      : null
  return {
    id: hash(`${notice.text}\n${link?.url ?? ''}`),
    text: notice.text,
    link,
    endsAt: notice.endsAt,
  }
}

/** La regla que esconde el aviso a quien lo cerró (data-notice-closed, del script del <head>). */
export const noticeClosedStyle = (id: string) =>
  `html[data-notice-closed="${id}"] .ask-news{display:none}`

// Las comprobaciones del panel (src/globals/SiteSettings.ts).

type Siblings = { siblingData?: Record<string, unknown> }

export function validateNoticeUrl(value: unknown): true | string {
  if (value == null || (typeof value === 'string' && !value.trim())) return true
  if (typeof value === 'string' && isNoticeUrl(value.trim())) return true
  return s.errors.url
}

export function validateNoticeEnd(value: unknown, { siblingData }: Siblings): true | string {
  const end = date(value)
  const start = date(siblingData?.startsAt)
  if (end && start && Date.parse(end) <= Date.parse(start)) {
    return s.errors.end
  }
  return true
}

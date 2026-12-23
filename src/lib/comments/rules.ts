// Las reglas de los comentarios de las guías de misión (D-16, S20). Sin base ni red: las usan
// el servidor (http.ts, store.ts) y la isla del navegador (el contador de caracteres).

/** S20.5: «1000 caracteres, solo texto». Se cuentan caracteres (puntos de código), no bytes. */
export const COMMENT_MAX_CHARS = 1000
/** S20.4: el autor edita su comentario durante 15 minutos. */
export const EDIT_WINDOW_MS = 15 * 60_000
/** S20.5: «como mucho 5 comentarios por hora por persona». */
export const COMMENT_LIMIT = { max: 5, windowMs: 60 * 60_000 }
/** Ediciones y borrados por miembro y minuto, en su propio cubo (no el del progreso). */
export const EDIT_LIMIT = { max: 30, windowMs: 60_000 }
/** Reportes por miembro y hora: de sobra para quien reporta de buena fe. */
export const REPORT_LIMIT = { max: 20, windowMs: 60 * 60_000 }
/** S20.1: con 3 reportes un comentario se oculta solo hasta que lo mire el panel. */
export const AUTO_HIDE_REPORTS = 3
/**
 * Solo cuentan para ese auto-ocultado los reportes de cuentas con al menos 3 días de vida al
 * reportar: tres cuentas recién creadas no esconden el comentario de nadie. Los demás reportes
 * se guardan y el panel los ve igual.
 */
export const MIN_REPORTER_AGE_MS = 3 * 24 * 60 * 60_000
/** Comentarios por página de la guía. */
export const COMMENTS_PAGE_SIZE = 20

/** S20.7: «Spam o publicidad», «Insulta o acosa a alguien», «Otra cosa». */
export const REPORT_REASONS = ['spam', 'offensive', 'other'] as const
export type ReportReason = (typeof REPORT_REASONS)[number]

export const isReportReason = (value: unknown): value is ReportReason =>
  typeof value === 'string' && (REPORT_REASONS as readonly string[]).includes(value)

/** Las claves de `member_rate_limit` de los comentarios de un miembro (se borran con él). */
export const commentRateKeys = (memberId: string) => [
  `comments:${memberId}`,
  `comment-edits:${memberId}`,
  `comment-reports:${memberId}`,
]

// Controles C0 y C1 menos el salto de línea, y los que cambian la dirección del texto (un
// comentario no puede dar la vuelta a lo que se lee después de él).
// Escritos como escapes (String.raw) para que el archivo no guarde caracteres invisibles.
const CONTROLS = String.raw`\x00-\x09\x0B-\x1F\x7F-\x9F`
const BIDI = [
  [0x200e, 0x200f],
  [0x202a, 0x202e],
  [0x2066, 0x2069],
]
  .map(([from, to]) => `\\u${from.toString(16)}-\\u${to.toString(16)}`)
  .join('')
const UNSAFE = new RegExp(`[${CONTROLS}${BIDI}]`, 'g')

/** Algo que se ve: ni espacios ni caracteres de formato (ancho cero, uniones). */
const VISIBLE = /[^\p{Cf}\s]/u

/**
 * Un texto que escribe un miembro listo para guardar, o `null` si no vale: los saltos de línea
 * pasan a `\n`, sin controles, sin más de una línea en blanco seguida y sin espacios en los
 * extremos; con algo visible y como mucho `max` caracteres. El HTML se queda como texto: nadie lo
 * interpreta. Lo usan los comentarios y el tablero de anuncios (src/lib/board/rules.ts).
 */
export function parsePlainText(value: unknown, max: number): string | null {
  if (typeof value !== 'string') return null
  const text = value
    .replace(/\r\n?/g, '\n')
    .replace(UNSAFE, '')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
  return !VISIBLE.test(text) || [...text].length > max ? null : text
}

/** El texto de un comentario: entre 1 y 1000 caracteres (S20.5). */
export const parseCommentBody = (value: unknown): string | null =>
  parsePlainText(value, COMMENT_MAX_CHARS)

/** El id de una guía: un entero positivo de Postgres, como número o como texto de dígitos. */
export function parseGuideId(value: unknown): number | null {
  const n = typeof value === 'string' && /^\d{1,10}$/.test(value) ? Number(value) : value
  return typeof n === 'number' && Number.isInteger(n) && n > 0 && n < 2 ** 31 ? n : null
}

/** Si el autor aún puede editar un comentario escrito en `createdAt` (S20.4). */
export const canEdit = (createdAt: Date, now: number): boolean =>
  now - createdAt.getTime() < EDIT_WINDOW_MS

// Las reglas del tablero de anuncios (C1), aprobadas por el dueño el 2026-12-23. Sin base ni red:
// las usan el servidor y las islas del navegador. Publicar es de Premium y responder, de cualquier
// cuenta; eso lo decide el servidor en cada petición.
import { REPORT_LIMIT, parsePlainText } from '@/lib/comments/rules'

const HOUR = 60 * 60_000
const DAY = 24 * HOUR

/** «Un anuncio dura 3 días y su autor puede renovarlo»: publicarlo y renovarlo dan lo mismo. */
export const POST_TTL_MS = 3 * DAY
/** Caducado el anuncio, su conversación se lee cerrada 7 días más y luego se borra. */
export const CLOSED_THREAD_MS = 7 * DAY
/** Lo reportado espera a su revisión hasta 30 días más, y después se borra igual. */
export const REPORTED_WAIT_MS = 30 * DAY
/** «Hasta 5 anuncios abiertos por cuenta». */
export const MAX_OPEN_POSTS = 5

export const POST_MAX_CHARS = 280
export const MESSAGE_MAX_CHARS = 500
/** El texto de un anuncio publicado sin escribir nada. */
export const DEFAULT_POST_BODY = 'Busco gente para esto.'
/** Cuánta gente puede faltar: con el autor, un grupo de Dofus son 8. */
export const MAX_NEEDED = 7
export const MAX_LEVEL = 200

/** Los límites de peticiones de un miembro (`takeLimit`). */
export const BOARD_LIMITS = {
  publish: { max: 5, windowMs: DAY },
  /** Renovar, completar, sumar o quitar a alguien, borrar, bloquear y marcar como leído. */
  edit: { max: 60, windowMs: 60_000 },
  message: { max: 30, windowMs: HOUR },
  report: REPORT_LIMIT,
} as const

/** Las claves de `member_rate_limit` del tablero de un miembro (se borran con él). */
export const boardRateKeys = (memberId: string) => [
  `board-publish:${memberId}`,
  `board-edits:${memberId}`,
  `board-messages:${memberId}`,
  `board-reports:${memberId}`,
]

/** Para qué se busca gente: una mazmorra, una misión o el paso entero de una checklist. */
export const TARGET_KINDS = ['dungeon', 'quest', 'step'] as const
export type TargetKind = (typeof TARGET_KINDS)[number]

/**
 * El destino de un anuncio. `ref` es el id de DofusDB de la mazmorra o de la misión, o el `stepId`
 * del paso: nunca un número de paso ni una dirección, que cambian.
 */
export type Target = { kind: TargetKind; ref: string }

const DOFUS_ID = /^[1-9]\d{0,9}$/
const STEP_ID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/

/** El destino, o `null` si no tiene la forma de uno. Cada destino se escribe de una sola manera. */
export function parseTarget(kind: unknown, ref: unknown): Target | null {
  if (typeof ref !== 'string') return null
  const known = TARGET_KINDS.find((one) => one === kind)
  if (!known) return null
  return (known === 'step' ? STEP_ID : DOFUS_ID).test(ref) ? { kind: known, ref } : null
}

const wholeBetween = (value: unknown, max: number): number | null =>
  typeof value === 'number' && Number.isInteger(value) && value >= 1 && value <= max ? value : null

/** El nivel del personaje, de 1 a 200. */
export const parseLevel = (value: unknown) => wholeBetween(value, MAX_LEVEL)
/** Cuánta gente falta, de 1 a 7. */
export const parseNeeded = (value: unknown) => wholeBetween(value, MAX_NEEDED)

/** El texto del anuncio: hasta 280 caracteres; sin nada escrito, el de siempre. */
export function parsePostBody(value: unknown): string | null {
  if (typeof value !== 'string') return null
  return parsePlainText(value, POST_MAX_CHARS) ?? (isBlank(value) ? DEFAULT_POST_BODY : null)
}

/** Un mensaje de la conversación: de 1 a 500 caracteres. */
export const parseMessageBody = (value: unknown) => parsePlainText(value, MESSAGE_MAX_CHARS)

/** Sin nada visible, por largo que sea: `parsePlainText` lo rechaza con cualquier tope. */
const isBlank = (value: string) => parsePlainText(value, Infinity) === null

/**
 * En qué momento está un anuncio: `live`, recibe respuestas; `closed`, caducó y su gente aún puede
 * leer la conversación; `gone`, ya no lo lee nadie y toca borrarlo. Caducar es comparar la fecha:
 * no hay ningún proceso que lo haga.
 */
export type PostPhase = 'live' | 'closed' | 'gone'
export function postPhase(expiresAt: Date, now: number): PostPhase {
  const over = now - expiresAt.getTime()
  if (over < 0) return 'live'
  return over < CLOSED_THREAD_MS ? 'closed' : 'gone'
}

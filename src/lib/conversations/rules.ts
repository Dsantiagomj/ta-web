// Lo que cumplen todas las conversaciones entre miembros, las del tablero (C1) y las de los
// intercambios de almas (C2). Sin base ni red.
import { parsePlainText } from '@/lib/comments/rules'

import { MESSAGE_MAX_CHARS } from './limits'

export * from './limits'

const HOUR = 60 * 60_000

/** Cuántos mensajes escribe un miembro en cada sitio (`takeLimit`). */
export const MESSAGE_LIMIT = { max: 30, windowMs: HOUR } as const
/** Lo reportado espera a su revisión hasta 30 días más, y después se borra igual. */
export const REPORTED_WAIT_MS = 30 * 24 * HOUR

/** Un mensaje: de 1 a 500 caracteres, o `null` si no vale. */
export const parseMessageBody = (value: unknown) => parsePlainText(value, MESSAGE_MAX_CHARS)

/** Hasta qué momento se leyó, en ms: el `createdAt` del último mensaje que se enseñó. */
export function parseUntil(value: unknown): number | null {
  const until = typeof value === 'string' ? Date.parse(value) : NaN
  return until > 0 ? until : null
}

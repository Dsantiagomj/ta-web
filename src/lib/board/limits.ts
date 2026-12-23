// Las medidas del tablero de anuncios que también necesita el navegador: aparte de rules.ts, y sin
// importar más que otras medidas, para que el panel no baje las reglas de los textos (AGENTS.md,
// Notice board UI).
export { MESSAGE_MAX_CHARS } from '@/lib/conversations/limits'

/** De qué es un aviso del canal en vivo (src/lib/live/hub.ts) cuando cambia un anuncio. */
export const BOARD_TOPIC = 'tablero'

export const POST_MAX_CHARS = 280
/** Cuánta gente puede faltar: con el autor, un grupo de Dofus son 8. */
export const MAX_NEEDED = 7
export const MAX_LEVEL = 200
/** El mensaje que manda «Quiero unirme»: por él sabe el servidor quién lo pidió. No se traduce. */
export const JOIN_TEXT = 'Quiero unirme al grupo.'

const wholeBetween = (value: unknown, max: number): number | null =>
  typeof value === 'number' && Number.isInteger(value) && value >= 1 && value <= max ? value : null

/** El nivel del personaje, de 1 a 200. */
export const parseLevel = (value: unknown) => wholeBetween(value, MAX_LEVEL)
/** Cuánta gente falta, de 1 a 7. */
export const parseNeeded = (value: unknown) => wholeBetween(value, MAX_NEEDED)

// Las medidas de los intercambios que también necesita el navegador: aparte de rules.ts, y sin
// importar nada, para que el panel no baje las reglas del servidor (como src/lib/board/limits.ts).

/** De qué es un aviso del canal en vivo (src/lib/live/hub.ts) cuando cambia un intercambio. */
export const TRADES_TOPIC = 'intercambios'

/** Almas distintas que caben en cada lado de un intercambio. */
export const MAX_SOULS_PER_SIDE = 12
/** El mensaje que puede acompañar a una oferta. */
export const OFFER_NOTE_MAX_CHARS = 280

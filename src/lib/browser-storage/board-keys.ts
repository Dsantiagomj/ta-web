// Las claves del tablero y de los intercambios, como ./keys.ts: solo nombres y sin imports. Aparte
// para que sus páginas no carguen las de toda la web.

/** El tablero de anuncios: todas sus claves empiezan así, y se borran juntas al cerrar sesión. */
export const BOARD_PREFIX = 'ta-web:tablero-'
/** Lo escrito a medias y la vuelta al paso, en `sessionStorage`; el último aviso, en el navegador. */
export const BOARD_DRAFTS_KEY = `${BOARD_PREFIX}borradores`
export const BOARD_WAY_BACK_KEY = `${BOARD_PREFIX}vuelta`
export const BOARD_SEEN_KEY = `${BOARD_PREFIX}aviso`
/** Los intercambios de almas, con el mismo prefijo: la vuelta a la lista del Ocre y el último aviso. */
export const TRADES_WAY_BACK_KEY = `${BOARD_PREFIX}intercambios-vuelta`
export const TRADES_SEEN_KEY = `${BOARD_PREFIX}intercambios-aviso`

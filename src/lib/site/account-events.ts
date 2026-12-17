// El evento con el que /cuenta avisa a la cabecera de que la cuenta cambió (la imagen o el
// personaje). Vive fuera de src/lib/members: lo importa AccountSlot, que va en el JavaScript de
// todas las páginas.
export const ACCOUNT_CHANGED_EVENT = 'ta:cuenta'

/**
 * El evento con el que una isla del progreso pide cambiar de personaje (PREM-1): `detail.id`.
 * Lo atiende el menú de la cuenta (`AccountButton`), que es quien sincroniza, con
 * `preventDefault()`; si nadie lo atiende (la sesión caducó), `dispatchEvent` devuelve `true`.
 */
export const PICK_CHARACTER_EVENT = 'ta:personaje'

// El nombre de cada cosa que la web guarda en el navegador (SA-43; AGENTS.md, Members and progress).
// Solo nombres y sin imports: lo usan también el script del <head> (mode-script.ts) y módulos que
// no pueden cargar el que lee su valor. El formato de cada valor vive con quien lo lee y lo escribe.
//
// Están en el navegador de cada lector: cambiar un nombre pierde lo que tenía guardado. Los fija
// tests/unit/browser-storage-keys.test.tsx.

/** El progreso de todas las checklists y misiones (checklists/progress/store.ts). */
export const PROGRESS_KEY = 'ta-web:progress'
/**
 * El evento de `window` con el que el almacén avisa a esta pestaña de que el progreso cambió (el
 * navegador solo avisa con `storage` a las demás). Lo escucha `onProgressChange` (follow.ts).
 */
export const PROGRESS_EVENT = 'ta:progreso'
/** El progreso del navegador que se apartó al entrar en una cuenta (progress-sync/guest.ts). */
export const GUEST_KEY = 'ta-web:progress-guest'
/** Lo que falta por enviar a la cuenta, el estado de la sincronización y su préstamo (queue.ts). */
export const QUEUE_KEY = 'ta-web:progress-queue'
export const STATE_KEY = 'ta-web:progress-sync'
export const LOCK_KEY = 'ta-web:progress-sync-lock'
/** Cuándo se descargó la última copia de seguridad, en milisegundos. */
export const BACKUP_AT_KEY = 'ta-web:backup-at'

/** Los personajes de la cuenta y los últimos usados (checklists/progress/character*.ts). */
export const CHARACTER_KEY = 'ta-web:character'
/**
 * El evento de `window` con el que se avisa a esta pestaña de que los personajes o el activo
 * cambiaron, como `PROGRESS_EVENT` con el progreso. Lo escucha `onCharacterChange` (character.ts).
 */
export const CHARACTER_EVENT = 'ta:personaje-activo'
export const RECENT_CHARACTERS_KEY = 'ta-web:recent-characters'
/** El planificador sin personaje; el de cada uno es `plannerKey` (planner/client/state.ts). */
export const PLANNER_KEY = 'ta-web:planner'
/** Por dónde iba cada personaje (resume/record.ts). */
export const RESUME_KEY = 'ta-web:resume'
/** El evento de `window` con el que la cabecera avisa de que la cuenta dijo que no hay Premium. */
export const NO_PREMIUM_EVENT = 'ta:sin-premium'
/** Las guías guardadas sin conexión en este dispositivo (offline/device.ts). */
export const OFFLINE_KEY = 'ta-web:offline'
/** El correo que espera verificarse; en `sessionStorage`, solo esta pestaña. */
export const PENDING_EMAIL_KEY = 'ta-web:entrar-correo'

/** Los ajustes de las checklists (components/checklist/settings.ts). */
export const CHECKLIST_SETTINGS_KEY = 'ta-web:checklist-settings'

/** La lista de ofrendas del Almanax (components/almanax/plan-store.ts). */
export const ALMANAX_PLAN_KEY = 'ta-web:almanax'

/** El último aviso de la portada que se cerró. */
export const NOTICE_CLOSED_KEY = 'ta-web:notice-closed'

/** «Encima del juego»: todas sus claves empiezan así. */
export const OVERLAY_PREFIX = 'ta-encima'
/** Los ajustes de la ventana. Con guion: con dos puntos sería el paso de una guía. */
export const OVERLAY_SETTINGS_KEY = `${OVERLAY_PREFIX}-ajustes`
/** Hasta que hubo ajustes, el tamaño del texto, de 1 a 3: se lee y se quita al guardarlos. */
export const OVERLAY_SIZE_KEY = `${OVERLAY_PREFIX}:tamano`
/** El paso de la ventana en cada guía, de cada personaje (overlay/read-guide.ts). */
export const overlayStepKey = (slug: string) => `${OVERLAY_PREFIX}:${slug}`
/** Hasta v1.24.0, la ventana se cerró agrandada (shot-window.ts). */
export const OVERLAY_GROWN_KEY = `${OVERLAY_PREFIX}-agrandada`

/** El tablero de anuncios: todas sus claves empiezan así, y se borran juntas al cerrar sesión. */
export const BOARD_PREFIX = 'ta-web:tablero-'
/** Lo escrito a medias y la vuelta al paso, en `sessionStorage`; el último aviso, en el navegador. */
export const BOARD_DRAFTS_KEY = `${BOARD_PREFIX}borradores`
export const BOARD_WAY_BACK_KEY = `${BOARD_PREFIX}vuelta`
export const BOARD_SEEN_KEY = `${BOARD_PREFIX}aviso`
/** Los intercambios de almas, con el mismo prefijo: la vuelta a la lista del Ocre y el último aviso. */
export const TRADES_WAY_BACK_KEY = `${BOARD_PREFIX}intercambios-vuelta`
export const TRADES_SEEN_KEY = `${BOARD_PREFIX}intercambios-aviso`

/** La mejor partida de cada juego de /juegos en este navegador (components/games/best.ts). */
export const GAMES_KEY = 'ta-web:juegos'

/** Los pliegues del menú del panel. */
export const PANEL_FOLDS_KEY = 'ta-panel-nav-folds'

// Los textos de «Encima del juego» (PREM-5, DESIGN.md, Game overlay). Aparte de gameStrings:
// solo los usa la isla de /compacto, y así no entran en el JavaScript de la guía ISR.
export const overlayStrings = {
  open: 'Encima del juego',
  openLabel: 'Abrir la guía en una ventana pequeña encima del juego',
  focus: 'Ir a la ventana encima del juego',
  blocked:
    'El navegador no dejó abrir la ventana. Permite las ventanas emergentes de este sitio y vuelve a probar.',
  /** Si lo de dentro de la ventana no pudo bajar (sin red). */
  failed: 'No pudimos abrir la ventana. Revisa tu conexión e inténtalo otra vez.',
  windowTitle: (title: string) => `${title} · Encima del juego`,
  /** La marca del paso en el que está la ventana, sobre ese paso de la página. */
  here: 'En la ventana',
  step: (n: number, total: number) => `Paso ${n} de ${total}`,
  minimize: 'Minimizar la ventana',
  restore: 'Agrandar la ventana',
  needs: 'Necesitarás',
  prev: 'Anterior',
  next: 'Siguiente',
  last: 'Último paso',
  /** El último paso, en una guía cuya misión se puede marcar. */
  markDone: 'Marcar como hecha',
  undo: 'Hecha · deshacer',
  isDone: 'Hecha',
  /** Con el personaje activo; sin sincronizar no hay nombre que decir. */
  doneFor: (name: string) => (name ? `Misión hecha con ${name}` : 'Misión hecha'),
  undoneFor: (name: string) => (name ? `Misión sin hacer con ${name}` : 'Misión sin hacer'),
  notMarked: 'No se pudo marcar. Mira la guía.',
  /** La siguiente del logro, en el último paso: sigue en la misma ventana. */
  nextQuest: 'Siguiente misión',
  nextQuestLabel: (title: string) => `Siguiente misión: ${title}`,
  nextFailed: 'No se pudo cargar la siguiente guía. Inténtalo otra vez.',
  /** La siguiente es una guía de solo texto: la ventana va por pasos y no puede enseñarla. */
  nextNoSteps: 'La siguiente guía no va por pasos. Ábrela en la web.',
  keys: 'También con las flechas ← y → del teclado',
  shotsOpen: 'Ver capturas',
  shotsClose: 'Ocultar capturas',
  bigShot: 'Ver la captura grande',
  closeBig: 'Cerrar la captura',
  /** La ventana aparte de la captura grande (shot-window.ts). */
  shotTitle: (title: string) => `${title} · Captura`,
  shotHint: 'Esc o clic para cerrar',
  copied: (text: string) => `Copiado: ${text}`,
  copyFailed: (text: string) => `No se pudo copiar. Escribe: ${text}`,
  notOnTop:
    'En este navegador la ventana no se queda encima del juego: ponla al lado. En Chrome o Edge sí se queda encima.',
}

/** Los ajustes de la ventana (el engranaje). */
export const overlaySettingsStrings = {
  open: 'Ajustes de la ventana',
  title: 'Ajustes',
  close: 'Cerrar los ajustes',
  shots: 'Capturas',
  shotsHint: 'En cada paso puedes abrirlas u ocultarlas.',
  shotsOptions: { hidden: 'Ocultas', small: 'Miniaturas', wide: 'A lo ancho' },
  size: 'Tamaño de letra',
  sizeOptions: { 1: 'Pequeña', 2: 'Mediana', 3: 'Grande' },
  mode: 'Modo',
  modeOptions: { page: 'Como la web', light: 'Claro', dark: 'Oscuro' },
  after: 'Al marcar «Hecha»',
  afterOptions: { next: 'Ir a la siguiente', stay: 'Quedarme' },
  saved: 'Se guardan en este navegador.',
}

/**
 * Los textos de la ventana de la checklist, misión a misión (checklist-encima). Los que son
 * iguales (abrir, tamaño, capturas, copiar) son los de overlayStrings.
 */
export const checklistOverlayStrings = {
  openLabel: 'Abrir la checklist en una ventana pequeña encima del juego, una misión a la vez',
  where: (n: number, total: number) => `Paso ${n} de ${total}`,
  stepN: (n: number) => `Paso ${n}`,
  quest: (n: number, total: number) => `Misión ${n} de ${total}`,
  /** Junto a «Misión 2 de 5», si ya está hecha. */
  isDone: 'Hecha',
  markDone: 'Hecha',
  undo: 'Hecha · deshacer',
  /** La que Torre deja a medias en este paso: se sigue sin marcarla, el paso la deja en su sitio. */
  reached: 'Llegué hasta aquí',
  /** La que solo se toma: no se marca. */
  nextQuest: 'Siguiente misión',
  completeStep: (n: number) => `Completar paso ${n}`,
  prevQuest: 'Misión anterior',
  nextQuestLabel: 'Misión siguiente',
  givenBy: 'La da',
  upTo: 'Hasta dónde, en esta checklist',
  guide: 'Guía de Torrente Arcano',
  openGuide: 'abrir en la web',
  loading: 'Cargando la guía…',
  guideFailed: 'No se pudo cargar la guía.',
  noGuide: 'Esta misión todavía no tiene guía en Torrente Arcano.',
  stepLoading: 'Cargando el paso…',
  stepFailed: 'No se pudo cargar el paso.',
  retry: 'Reintentar',
  noQuests: 'Este paso no tiene misiones: complétalo cuando lo termines.',
  stepNeeds: 'Necesitarás en este paso',
  /** Lo que ya se tiene de la lista del paso. */
  owned: (have: number, total: number) => `${have} de ${total}`,
  questNeeds: 'Necesitarás',
  dots: 'Misiones del paso',
  dot: (name: string, done: boolean) => (done ? `${name} (hecha)` : name),
  stepDoneStay: (n: number) => `Paso ${n} hecho.`,
  stepDone: (n: number, next: number) => `Paso ${n} hecho. Ahora el ${next}.`,
  allDone: '¡Checklist completa!',
  notMarked: 'No se pudo marcar. Mira la checklist.',
}

/** El buscador de la ventana de la guía: abre otra guía en la misma ventana (SearchPanel.tsx). */
export const overlaySearchStrings = {
  open: 'Buscar otra guía',
  title: 'Buscar una guía',
  close: 'Cerrar el buscador',
  label: 'Nombre de la misión',
  placeholder: 'Nombre de la misión',
  hint: 'Escribe el nombre de una misión: su guía se abre aquí mismo, sin cerrar la ventana.',
  short: 'Escribe una letra más.',
  loading: 'Cargando las guías…',
  failed: 'No se pudieron cargar las guías.',
  retry: 'Reintentar',
  none: (query: string) => `Ninguna guía se llama «${query}».`,
  many: 'Hay muchas más: sigue escribiendo.',
  results: 'Guías',
  /** Las guías que ya pasaron por la ventana, para volver a ellas. */
  here: 'En esta ventana',
  current: 'Abierta',
  /** La guía por la que se abrió la ventana. */
  page: 'La de la página',
  opening: 'Abriendo…',
  openFailed: 'No se pudo abrir la guía. Inténtalo otra vez.',
  /** Una guía de solo texto: la ventana va por pasos y no puede enseñarla. */
  noSteps: 'Esta guía no va por pasos. Ábrela en la web.',
  back: 'En el paso 1, «Anterior» vuelve a la guía de antes.',
  /** En la ventana de la checklist. */
  checklistHint:
    'Escribe el nombre de una misión: su guía se abre encima de la checklist, que te espera donde la dejaste.',
  returnTo: 'Volver a la checklist',
}

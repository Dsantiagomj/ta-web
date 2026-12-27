import { formatAmount } from '../guides/display'
import { indexIslandStrings } from './index-strings'

// Textos de las páginas de logro y de los metalogros: el panel, la página del logro y el
// índice de metalogros.
// Un segundo idioma sería traducir este módulo.

/** Las tres partes del índice de metalogros. */
export type GroupSection = 'stories' | 'zones' | 'seasonal'

/** Si la página se ve en el sitio: lo decide Torre, nunca el refresco de DofusDB. */
export const PAGE_STATES = ['published', 'preparing'] as const
export type PageState = (typeof PAGE_STATES)[number]

/** Si un valor es uno de los estados de «Visible en la web». */
export const isPageState = (value: unknown): value is PageState =>
  PAGE_STATES.includes(value as PageState)

export const achievementStrings = {
  sections: {
    stories: 'Misiones generales e historias',
    zones: 'Zonas',
    seasonal: 'Eventos de temporada',
  } satisfies Record<GroupSection, string>,
  /** El formulario del metalogro (S6 de odd/tasks/panel-escritura.md). */
  groupPanel: {
    kind: 'Metalogro',
    where:
      'Agrupa logros. No tiene página propia: en /metalogros es una tarjeta que abre un panel ' +
      'con sus logros.',
    bannerTitle: 'El nombre y la sección vienen del juego.',
    bannerText:
      'Al crear el metalogro o cambiar su categoría, lo vacío se rellena con lo que da el juego; ' +
      '«Rellenar con datos del juego», bajo la categoría, vuelve a copiar solo lo vacío. Lo que ' +
      'corrijas no lo pisa ningún refresco y lo que vacíes se queda vacío.',
    readTitle: 'Lo que lee la gente',
    readHelp: 'Sale arriba del panel, antes de la lista de logros.',
    cardTitle: 'Cómo sale en /metalogros',
    cardHelp: 'La tarjeta del índice. Mira la vista de abajo.',
    technicalDetail: 'orden',
    sectionLabel: 'Sección del índice',
    sectionDescription: 'Antes «Grupo del índice». Del juego.',
    sectionCards: {
      stories: { help: 'En el orden del juego.' },
      zones: { help: 'De la A a la Z, sola.' },
      seasonal: { help: 'De la A a la Z, sola.' },
    },
    representativeLabel: 'Personaje de la tarjeta',
    representativeDescription:
      'Su imagen sale recortada a la derecha de la tarjeta. Vacío: sale el icono del primer ' +
      'logro. Antes «Representante».',
    orderPlaceholder: 'Solo cuenta en Misiones generales e historias',
    previewTitle: 'Así se verá en /metalogros',
  },
  states: {
    published: 'Publicada',
    preparing: 'En preparación',
  } satisfies Record<PageState, string>,
  admin: {
    /** Las pestañas del formulario (A-22). */
    tabs: { quests: 'Misiones', text: 'Texto', rewards: 'Recompensas' },
    achievementDescription:
      'Al crear la página o cambiar de logro, lo vacío se rellena con sus datos. Lo que ' +
      'cambies no lo pisa ningún refresco, y lo que vacíes se queda vacío; «Rellenar con ' +
      'datos del juego» vuelve a copiar lo vacío cuando quieras. Si el logro no está en el juego, ' +
      'déjalo vacío y escribe el nombre y lo demás a mano.',
    categoryDescription:
      'Sus logros son los de esta categoría. Al crear el metalogro o cambiar de categoría, lo ' +
      'vacío se rellena con sus datos; «Rellenar con datos del juego» vuelve a copiar lo vacío ' +
      'cuando quieras. Sin categoría (Misiones de templo), el metalogro tiene solo guías o ' +
      'ninguna página.',
    prerequisitesDescription:
      'Opcional. Vacío: salen solas las misiones previas de fuera del logro. Si escribes ' +
      'alguna fila, salen las tuyas, en tu orden. Elige su guía para enlazarla.',
    pathsDescription:
      'Solo para un logro que se divide, como El monárquico (Traidor y No traidor). Escribe ' +
      'una vía por fila, en orden. Cada fila de «Misiones» con tantas misiones como vías se ' +
      'reparte: la primera misión es de la primera vía, la segunda de la segunda, y así; ' +
      'arrástralas para cambiarlas. Las filas de antes de la primera que se reparte son ' +
      'comunes. Vacío: el logro no se divide.',
    pathsTooFew: 'Escribe al menos dos vías, o deja la lista vacía si el logro no se divide.',
    pathsBlank: 'Escribe el nombre de cada vía.',
    noAchievement: 'Sin logro del juego: escribe tú este dato.',
    nameRequired: 'Escribe un nombre o enlaza el dato del juego.',
    noCategory: 'Sin categoría del juego: escribe tú este dato.',
    alternatives: (name: string, count: number) => `${name} (una de ${count})`,
    stateDescription:
      'Publicada: se ve y se puede abrir. En preparación: se ve apagada, sin enlace, con la ' +
      'etiqueta «En preparación». Lo decides tú; el refresco de los datos no lo cambia. ' +
      'Además, pulsa «Publicar cambios» arriba para que lo que cambies salga en la web.',
    slugTaken: (slug: string, owner: string) =>
      `/${slug} ya es la página de ${owner}: elige otra dirección.`,
  },
  /** El editor de la pestaña «Misiones» (QuestRoute) y el selector de misiones (QuestPicker). */
  editor: {
    heading: 'Misiones del logro',
    intro: 'En el orden en que se hacen. Cada misión dice si ya tiene guía.',
    splitSwitch: 'El logro se divide en vías',
    pathsLabel: 'Vías',
    addPath: 'Vía',
    pathName: (position: number) => `Nombre de la vía ${position}`,
    removePath: 'Quitar vía',
    unnamedPath: 'Sin nombre',
    defaultPath: (position: number) => `Vía ${position}`,
    guide: {
      published: 'Guía publicada',
      draft: 'Guía en borrador',
      create: 'Crear guía',
      openPublished: (quest: string) => `Abrir la guía publicada de ${quest}`,
      openDraft: (quest: string) => `Abrir la guía en borrador de ${quest}`,
      createFor: (quest: string) => `Crear la guía de ${quest}`,
    },
    questLevel: (level: number) => `Nivel ${level}`,
    questMissing: 'Misión sin cargar',
    questLoading: 'Cargando…',
    altKicker: 'Una de estas, a elegir (como la misión de clase)',
    emptyRow: 'Sin misión',
    fork: 'Aquí el logro se divide',
    slot: (path: string) => `Misión de ${path}`,
    shared: 'En todas las vías',
    swap: 'Intercambiar las vías de este paso',
    swapTitle: 'Intercambiar',
    rotate: 'Rotar',
    up: 'Subir',
    down: 'Bajar',
    remove: 'Quitar',
    removeQuest: (quest: string) => `Quitar ${quest} del paso`,
    removed: 'Misión quitada del logro. La guía no se borra.',
    rowName: 'Nombre en la página',
    rowNameHelp: 'Opcional. Vacío, sale el nombre de la misión.',
    renameRow: 'Cambiar nombre',
    add: { quest: 'Misión', split: 'Paso dividido', alt: 'Misiones a elegir' },
    partialSplit:
      'Falta la misión de alguna vía. Al guardar, el paso lleva solo las que ya elegiste ' +
      'y la página no lo reparte hasta que estén todas.',
    help: {
      split: (paths: string[]) =>
        'Hasta «Aquí el logro se divide», todos hacen las mismas misiones. Después, cada ' +
        'columna es una vía. Si una misión está en la columna equivocada, pulsa ⇄. El ' +
        `visitante verá un selector con ${paths.map((path) => `«${path}»`).join(' y ')}.`,
      splitLead: 'Cómo funcionan las vías.',
      plain:
        'Algunos logros tienen caminos distintos, como El monárquico (Traidor o No traidor). ' +
        'Activa «El logro se divide en vías» y cada camino tendrá su columna. Un recuadro ' +
        '«Una de estas» es otra cosa: el jugador hace solo una de esas misiones, como la de ' +
        'su clase.',
      plainLead: '¿El logro se divide?',
    },
    summary: {
      heading: 'Así se verá',
      common: (count: number) => (count === 1 ? '1 paso común' : `${count} pasos comunes`),
      steps: (count: number) => (count === 1 ? '1 paso, sin vías.' : `${count} pasos, sin vías.`),
      noSteps: 'Todavía no hay misiones.',
      pathEmpty: 'sin misiones',
      or: ' o ',
      arrow: ' › ',
      withoutGuide: (count: number) =>
        count === 1
          ? '1 misión saldrá con «Sin guía todavía».'
          : `${count} misiones saldrán con «Sin guía todavía».`,
      allGuides: 'Todas las misiones tienen guía.',
    },
    /** Las columnas de las listas de logros y de guías (S6). */
    columns: {
      coverageLabel: 'Misiones con guía',
      coverage: (guided: number, total: number) => `${guided} de ${total}`,
      noQuests: 'Sin misiones',
      placeLabel: 'Logro',
      step: (step: number) => `paso ${step}`,
      path: (path: string) => `vía ${path}`,
      noAchievement: 'Sin logro',
    },
    picker: {
      titles: {
        single: 'Añadir misión',
        alt: 'Misiones a elegir',
        alt2: 'La otra misión a elegir',
        more: 'Otra misión a elegir',
        fill: (path: string) => `Misión de la vía ${path}`,
        guide: 'Misión del juego',
      },
      descriptions: {
        single: 'Se añade al final. Luego puedes subirla o bajarla.',
        alt: 'Elige la primera; después, la otra alternativa.',
        alt2: 'El jugador hará solo una de las dos.',
        more: 'El jugador hará solo una de ellas.',
        fill: 'Elige la misión que se hace en esta vía.',
        guide:
          'Cada misión dice su nivel, su zona y su logro, para no confundir dos con el mismo nombre.',
      },
      searchLabel: 'Nombre de la misión',
      searchPlaceholder: 'Escribe parte del nombre',
      close: 'Cerrar',
      results: 'Misiones encontradas',
      loading: 'Buscando…',
      empty: 'Ninguna misión con ese nombre.',
      error: 'No se pudieron cargar las misiones. Prueba otra vez.',
      none: 'sin logro',
      detail: (level: string, zone: string, achievement: string) =>
        [level, zone, achievement].filter(Boolean).join(' · '),
      level: (level: number) => `Nivel ${level}`,
      levels: (min: number, max: number) => `Niveles ${min} a ${max}`,
      achievement: (name: string) => `logro ${name}`,
      already: 'Ya está',
      withGuide: 'Con guía',
      draft: 'Borrador',
      withoutGuide: 'Sin guía',
      hintPick: 'Enter elige',
      hintMove: 'Flechas mueven',
      hintClose: 'Esc cierra',
    },
  },
} as const

/** La página del logro, /<slug> (DESIGN.md, Achievement page). */
export const achievementPageStrings = {
  quests: (count: number) => (count === 1 ? '1 misión' : `${count} misiones`),
  /** La palabra sola, cuando la cifra va aparte en negrita. */
  questsWord: (count: number) => (count === 1 ? 'misión' : 'misiones'),
  levels: (min: number, max: number) => (min === max ? `Nivel ${min}` : `Niveles ${min} a ${max}`),
  points: (count: number) => (count === 1 ? '1 punto' : `${count} puntos`),
  /** Un logro sin misiones (Alineamiento): lo que pide el juego. */
  objectives: (count: number) => (count === 1 ? '1 objetivo' : `${count} objetivos`),
  objectivesWord: (count: number) => (count === 1 ? 'objetivo' : 'objetivos'),
  objectivesHeading: 'Lo que pide el logro',
  pointsWord: (count: number) => (count === 1 ? 'punto' : 'puntos'),
  metaSeparator: ' - ',
  index: 'Metalogros',
  needsTotal: 'Necesitarás en total',
  rewards: 'Recompensas del logro',
  questsHeading: 'Las misiones, en orden',
  /** Sobre las vías: desde qué misión dependen de la vía elegida. */
  pathsLead: (first: number) =>
    first > 1
      ? `Desde la misión ${first}, las misiones dependen de la vía que elijas.`
      : 'Las misiones dependen de la vía que elijas.',
  /** El nombre del selector de vía de «Necesitarás en total», para lectores de pantalla. */
  pathLabel: 'Vía',
  /** Una vía cuyas misiones no piden nada. */
  pathNeedsNone: 'Nada más.',
  questKicker: (position: number, level?: number) =>
    level ? `Misión ${position} - Nivel ${level}` : `Misión ${position}`,
  /** Bajo el título de la misión, en la lista numerada: el número ya dice su lugar. */
  questLevel: (level: number) => `Nivel ${level}`,
  needsGroups: {
    items: 'Objetos',
    tasks: 'Combates y mazmorras',
    // Provisional: Torre puede cambiarlo.
    others: 'Otros',
  },
  countsFor: 'Cuenta para',
  countsForLine: (achievements: number) => `Pide ${achievements} logros.`,
  previous: 'Logro anterior',
  next: 'Siguiente logro',
  navLabel: (group: string) => `Logros de ${group}`,
  preparing: 'En preparación',
  seo: {
    title: (name: string) => `${name}: logro de Dofus`,
    description: (name: string, quests: number) =>
      quests > 0
        ? `Las ${quests} misiones del logro ${name} de Dofus, en orden, con la guía de cada ` +
          'una, lo que necesitas y las recompensas.'
        : // Un logro sin misiones (Alineamiento): lo que pide el juego.
          `Lo que pide el logro ${name} de Dofus y sus recompensas.`,
  },
} as const

/** El índice de metalogros, /metalogros (DESIGN.md, Metalogros index). */
export const metalogrosStrings = {
  ...indexIslandStrings,
  zones: (count: number) => (count === 1 ? '1 zona' : `${formatAmount(count)} zonas`),
  achievements: (count: number) => (count === 1 ? '1 logro' : `${formatAmount(count)} logros`),
  quests: (count: number) => (count === 1 ? '1 misión' : `${formatAmount(count)} misiones`),
  questResult: (position: number, achievement: string, zone: string) =>
    `→ misión ${position} de ${achievement} · ${zone}`,
  /** Una guía que no está en un logro: la zona de su «Otras guías», si la tiene. */
  guideResult: (zone: string) => (zone ? `→ guía de ${zone}` : '→ guía de misión'),
  level: (level: number) => `Niv. ${level}`,
  levels: (min: number, max: number) => `Niv. ${min}–${max}`,
  prepPartial: (missing: number, total: number) =>
    `En preparación: ${missing} de sus ${total} logros`,
  sectionDescriptions: {
    stories: 'Las que no son de una zona, en el orden del juego.',
    zones: 'De la A a la Z.',
    seasonal: 'Islas que solo abren en su época del año.',
  } satisfies Record<GroupSection, string>,
  otherGuides: 'Otras guías',
  guides: 'Guías',
  searchLabel: 'Busca una zona, un logro o una misión',
  searchPlaceholder: 'Por ejemplo, Esto hace aguas',
  results: 'Resultados',
  /** Sin Premium, bajo la entradilla; detrás va «Ver Premium». */
  characterLock: 'Con Premium, aquí ves qué logros ya completó cada personaje.',
} as const

import { achievementPageStrings } from '../achievements/strings'
import { dofusIndexIslandStrings } from '@/components/dofus/index-island-strings'

// Los textos de las guías de Dofus: el panel, la página de cada Dofus y el índice. Un
// segundo idioma sería traducir este módulo.

export const dofusGuideStrings = {
  tags: {
    primordial: 'Primordial',
    event: 'Evento',
  },
  admin: {
    dofusDescription:
      'El Dofus como objeto del juego: de él sale el huevo de la tarjeta, del menú y de la página.',
    eggDescription:
      'Opcional. Si la subes, este huevo sale en la tarjeta del índice, el menú, la ventana de ' +
      'su checklist y la cabecera de la guía, en lugar del que trae el juego.',
    nameDescription: 'El nombre del Dofus, como sale en la tarjeta y en el título de la página.',
    slugDescription: 'La de la guía, la misma que en tu web: dofus-abisal.',
    orderDescription: 'Su lugar en la lista de guías: el 1 sale primero.',
    levelDescription: 'El nivel del Dofus en el juego.',
    tagDescription:
      'La pastilla de la tarjeta y el filtro del índice. Vacío si no es primordial ni de evento.',
    colorDescription: 'El brillo del huevo y el tinte de la tarjeta, en hexadecimal (#2a5aaa).',
    colorInvalid: 'Tiene que ser un color hexadecimal de seis cifras: #2a5aaa',
    aliasesDescription:
      'Para que el buscador lo encuentre aunque se escriba distinto: separados por comas ' +
      '(zanahoria, kaliptus). No se ven.',
    needsDescription:
      'Lo que pide el Dofus, por grupos. Un objeto enlazado sale con su icono y se copia de un clic.',
    needsTitleDescription: 'Vacío: «Necesitarás».',
    needGroupDescription:
      'En la guía, los grupos salen siempre en el orden de esta lista, elijas el que elijas.',
    needGroupSubtitleDescription:
      'Opcional: sale bajo el nombre del grupo, encima de sus filas. Por ejemplo «1 x Mazmorra» ' +
      'o «Dependiendo de tu nivel».',
    needsNoteDescription: 'Opcional: una nota sobre todo Necesitarás, encima de los grupos.',
    needItemNameDescription:
      'El nombre si el objeto no está enlazado. Enlazado, sale el nombre del objeto.',
    needItemNameRequired: 'Enlaza el objeto o escribe su nombre',
    partsLabel: 'Cómo se consigue',
    partsDescription:
      'Los logros y misiones que dan el Dofus. En la web sale como una lista con casillas.',
    introLabel: 'Introducción',
    introDescription:
      'El texto de Torre bajo la cabecera, antes de la lista de logros y misiones. Opcional.',
    outroLabel: 'Cierre',
    outroDescription: 'El último párrafo, después del paso a paso y antes del vídeo. Opcional.',
    metalogroLabels: { singular: 'Grupo de logros', plural: 'Grupos de logros' },
    metalogroDescription:
      'Varios logros bajo un título, en orden. No son los metalogros del menú: aquellos tienen ' +
      'su propia página.',
    achievementLabels: { singular: 'Logro', plural: 'Logros' },
    // El mismo nombre en cuatro sitios confundía: cada «Nota» dice ahora a qué se refiere.
    noteLabel: 'Nota junto al nombre',
    needsNoteLabel: 'Nota de Necesitarás',
    partNoteLabels: { singular: 'Consejo de Torre', plural: 'Consejos de Torre' },
    needNoteLabels: { singular: 'Fila escrita a mano', plural: 'Filas escritas a mano' },
    // Verificado en page.ts (hasOwnQuests): solo `pageQuests === false` usa las de Torre.
    pageQuestsLabel: 'Qué misiones enseña',
    pageQuestsCards: {
      true: {
        title: 'Las de su página de logro',
        help: 'Toma las misiones, en orden, de la página del logro. Si allí cambian, aquí también.',
      },
      false: {
        title: 'Otras que elijo',
        help:
          'Eliges tú las misiones de este logro, con su texto y su guía. No cambian si cambia ' +
          'la página del logro.',
      },
    },
    ownQuestsLabel: 'Tus misiones',
    ownQuestsDescription:
      'En el orden en que se hacen. Cuentan en las cifras de la guía y del índice.',
    ownQuestTitleDescription:
      'Tal como quieres que salga: «Heh, ¿dónde está Bizcana?» o «La fatalidad - El destino - ' +
      'La rivalidad».',
    ownQuestGuidesDescription:
      'La guía a la que lleva. Con varias, cada trozo del texto separado por « - » o « o » ' +
      'lleva a la suya, en orden.',
    achievementLinkLabel: 'Enlace mientras esté en preparación',
    achievementLinkDescription:
      'La dirección del logro en tu web de siempre (/en-marcha-hacia-la-aventura). Mientras ' +
      'su página esté «En preparación», el nombre lleva allí.',
    questTitleDescription: 'Vacío: el título de la guía.',
    looseQuestLinkDescription:
      'Si la fila no es una misión («Logro: Cazadores cazados»), a dónde lleva: ' +
      '/cazadores-cazados. Sale sin número.',
    looseQuestRequired: 'Elige la guía o escribe el texto',
    siteLinkInvalid:
      'Tiene que ser una dirección de la web que empiece por / (/cazadores-cazados) o una URL ' +
      'que empiece por http:// o https://',
    noteDescription: 'Una nota corta junto al nombre, como «(solo empezarla)».',
    bodyDescription: 'Para las guías paso a paso, como la Piñata de pino.',
    // La web lo pone en su propia sección, «El vídeo de Torre» (DofusVideo), no como un botón.
    videoDescription:
      'Pega el enlace de YouTube. Sin vídeo, no sale la sección «El vídeo de Torre».',
    videoPosterDescription:
      'La imagen que se ve antes de reproducir el vídeo. La importación trae la de YouTube.',
    indexDescription:
      'El índice /guias-dofus: las tarjetas salen de las guías de Dofus, en su orden.',
    indexIntroDescription: 'El texto bajo el título del índice.',
    /** Las pestañas del formulario (A-22). */
    tabs: {
      content: 'Contenido',
      facts: 'Ficha y tarjeta',
      needs: 'Necesitarás',
      settings: 'Ajustes',
    },
    tabHelp: {
      content:
        'La guía de arriba abajo, en el orden en que se lee en la web. Rellena las partes que necesites.',
      facts:
        'Los datos de la guía y su tarjeta en /guias-dofus. Lo que cambias aquí se ve en la tarjeta.',
      needs: 'Lo que hace falta antes de empezar: objetos, oficios, mazmorras, kamas.',
      settings: 'Lo que casi nunca se toca: el orden, la dirección y el enlace antiguo.',
    },
    technicalDetail: 'enlace antiguo',
    originalUrlLabel: 'Dirección original',
    // Verificado: ningún código lee originalUrl (las redirecciones salen de src/lib/redirects).
    originalUrlDescription:
      'Dónde estaba en la web antigua (Squarespace). La pone la importación; no hace falta tocarla.',
    context: {
      label: 'Dónde se ve esta guía',
      kind: 'Guía de Dofus',
      shows: [
        { text: 'su página {path}', path: '/{slug}' },
        { text: 'el índice {path}', path: '/guias-dofus' },
        { text: 'el menú Dofus' },
      ],
    },
    preview: {
      label: 'Vista previa de la tarjeta',
      title: 'Así se verá en /guias-dofus',
      noName: 'Sin nombre todavía',
    },
    checklistDescription: 'La checklist de este Dofus, si tiene: sale como tarjeta en la guía.',
  },
} as const

/** Los grupos de Necesitarás (need-groups.ts), en el panel y en la página. */
export const dofusNeedGroupLabels = {
  combates: 'Combates',
  mazmorras: 'Mazmorras',
  recursos: 'Recursos',
  equipables: 'Equipables',
  consumibles: 'Consumibles',
  oficios: 'Oficios',
  emotes: 'Emotes',
  logros: 'Logros',
  otros: 'Otros',
} as const

/** El índice de las guías de Dofus, /guias-dofus (DESIGN.md, Dofus guides index). */
export const dofusIndexStrings = {
  // El antetítulo, el título y el SEO del índice son de «Portada e índices»
  // (src/lib/site-copy/defaults.ts).
  ...dofusIndexIslandStrings,
  soon: 'En camino',
  soonLead: 'Torre está preparando estas guías.',
  checklist: 'Checklist',
  work: (quests: string, achievements: string) => `${quests} en ${achievements}`,
  how: 'Cómo se consigue',
  followGuide: 'Sigue el paso a paso',
  quests: (count: number) => (count === 1 ? 'Una sola misión' : 'Las misiones, en orden'),
  // «¿Vas por varios a la vez?»: lo fijo, que pinta el servidor.
  sharedTitle: '¿Vas por varios a la vez?',
  sharedLead:
    'Hay mazmorras que salen en más de una guía. Elige tus Dofus y mira cuáles comparten.',
  planner: 'El planificador junta todas sus misiones en una sola ruta.',
  openPlanner: 'Abrir el planificador',
} as const

/** La página de una guía de Dofus, /<slug> (DESIGN.md, Dofus guide page). */
export const dofusPageStrings = {
  index: 'Guías de Dofus',
  achievements: (count: number) => (count === 1 ? '1 logro' : `${count} logros`),
  quests: achievementPageStrings.quests,
  level: (level: number) => `Nivel ${level}`,
  metaSeparator: achievementPageStrings.metaSeparator,
  /** Tras el nivel: «Nivel 180, primordial». */
  kinds: { primordial: 'primordial', event: 'de evento' },
  start: 'Empezar',
  before: 'Antes de salir',
  prerequisites: 'Prerrequisitos',
  /** «Misión de Cania, nivel 120», bajo una misión previa. */
  questMeta: (zone?: string, level?: number) =>
    [zone && `Misión de ${zone}`, level && (zone ? `nivel ${level}` : `Nivel ${level}`)]
      .filter(Boolean)
      .join(', '),
  quest: 'Misión',
  achievement: 'Logro',
  needs: 'Necesitarás',
  needsAll: 'Ver todo lo que necesitas',
  needsLess: 'Ver menos',
  or: 'o',
  close: 'Cerrar',
  rewards: 'Recompensas',
  partsHeading: (achievements: number) =>
    achievements === 1 ? 'El logro' : 'Los logros, en orden',
  path: 'El camino',
  onlyQuest: 'Una sola misión',
  onlyAchievement: 'Un solo logro',
  achievementOf: (number: number, total: number) => `Logro ${number} de ${total}`,
  noGuide: 'Sin guía todavía',
  preparing: achievementPageStrings.preparing,
  body: 'Paso a paso',
  video: 'El vídeo de Torre',
  videoLead: 'Míralo aquí mismo.',
  watch: (name: string) => `Ver el vídeo del ${name}`,
  openChecklist: 'Abrir su checklist',
  end: 'Al final del camino',
  yours: (name: string) => `Tu ${name}`,
  which: '¿Cuál sigue?',
  reading: 'La guía que estás viendo',
  bar: 'Paradas del camino',
  barStart: 'El comienzo',
  barEnd: 'El final del camino',
  seo: {
    title: (name: string) => `${name}: guía de Dofus`,
    description: (name: string) =>
      `Cómo conseguir el ${name} en Dofus: qué pide, qué logros y misiones lo dan, en orden, ` +
      'con la guía de cada misión.',
  },
} as const

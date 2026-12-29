// Los textos de las checklists: el panel y el índice /checklists. Un segundo idioma sería
// traducir este módulo.
import { objectiveStrings } from './objective-strings'

/** El índice /checklists (DESIGN.md, Checklists index). Sin cifras: Torre suma checklists. */
// El antetítulo, el título, la entradilla, el aviso sin checklists y el SEO del índice son de
// «Portada e índices» (src/lib/site-copy/defaults.ts).
export const checklistIndexStrings = {
  preparing: 'En preparación',
  list: 'Checklists',
  guest: 'Sin cuenta, el progreso se guarda en tu navegador.',
  start: 'Empezar',
  /** Cuánto mide: «300 pasos, desde Incarnam», «337 almas, por etapas». */
  size: (kind: 'steps' | 'souls', size: number, slug: string) =>
    kind === 'souls'
      ? `${size} ${size === 1 ? 'alma' : 'almas'}, por etapas`
      : `${size} ${size === 1 ? 'paso' : 'pasos'}${slug === 'checklist-progresion' ? ', desde Incarnam' : ''}`,
  road: (names: string[]) => `Dofus del camino: ${names.join(', ')}.`,
  finder: {
    title: '¿Vas por un Dofus en concreto?',
    lead: 'Elige un Dofus: salen las checklists que te lo dan y el paso en que cae.',
    group: 'Dofus',
    guide: 'Ver su guía',
  },
  /** El mapa del equipo; lo que escribe también su isla está en components/checklists/team/team-text.ts. */
  team: {
    title: 'La misma checklist, con todo tu equipo',
    titleReal: 'Por dónde va tu equipo',
    lead: 'Marcar tus pasos es gratis. Con Premium, además:',
    leadEmpty: 'Aquí verás por dónde va cada personaje en cuanto marques sus pasos.',
    premium: 'Ver Premium',
    you: 'Tú',
    step: (n: number) => `Paso ${n}`,
    team: {
      name: 'Cada personaje, por su camino',
      text: 'Tu progreso va aparte en cada uno, y ves de un vistazo por dónde anda el equipo.',
      go: 'Abrir la checklist',
    },
    group: {
      name: 'En grupo con tus amigos',
      text: 'Los invitas con un enlace, tengan Premium o no. Cada uno marca lo suyo y se ve a quién le falta cada paso.',
      go: 'Hacer en grupo',
    },
    overlay: {
      name: 'Encima del juego',
      text: 'El paso en el que vas, en una ventana pequeña sobre Dofus. Lo marcas ahí mismo y sale el siguiente.',
      go: 'Abrir encima del juego',
    },
  },
} as const

export const checklistStrings = {
  segmentKinds: {
    plain: 'Texto',
    stop: 'Dejar una misión a medias',
    resolve: 'Terminar misiones pendientes',
    note: 'Nota',
    tip: 'Consejo',
    must: 'Hay que hacerlo',
    includes: 'Incluye',
  },
  /**
   * Lo que hace cada tipo de trozo de texto y, si el nombre cambió, cómo se llamaba (`was`):
   * Torre lo ve bajo el selector mientras aprende los nombres nuevos. Es solo del panel: la
   * página pública pinta cada tipo a su manera y no lee estos textos.
   */
  segmentKindGuide: {
    plain: { help: 'Un párrafo del paso, tal cual.', was: 'Normal' },
    stop: {
      help: 'Avanza una misión hasta un objetivo y para. Otro paso la termina después.',
      was: 'Detente aquí',
    },
    resolve: {
      help: 'Termina misiones que otros pasos dejaron a medias.',
      was: 'Aquí se resuelve',
    },
    note: { help: 'Un recuadro azul con algo que conviene saber.' },
    tip: { help: 'Un recuadro verde con un truco para ir más rápido.' },
    must: { help: 'Un recuadro ámbar con algo que no te puedes saltar.' },
    includes: { help: 'Lo que incluye el paso, en un recuadro.' },
  },
  kinds: {
    steps: 'Pasos de una guía',
    souls: 'Almas de una misión',
  },
  /** El ambiente de la página (DESIGN.md, Ambience): las partículas detrás del contenido. */
  ambiences: {
    egg: 'Motas del color de su Dofus',
    snow: 'Nieve',
    forest: 'Luciérnagas y hojas',
    theme: 'Las del tema de la web',
  },
  questKinds: {
    mandatory: 'Obligatoria',
    optional: 'Opcional',
    take: 'Solo tomarla',
  },
  needCategories: {
    resources: 'Recursos',
    consumables: 'Consumibles',
    equipment: 'Equipables',
    souls: 'Almas',
    creatures: 'Criaturas',
    cosmetics: 'Cosméticos',
  },
  achievementModes: {
    all: 'Completo',
    some: 'Solo algunas misiones',
    upto: 'Hasta una misión',
  },
  /** Lo de la pantalla de edición (odd/tasks/panel-escritura.md, S4). */
  panel: {
    context: {
      /** El nombre del campo, que el formulario no pinta: la tarjeta lleva su propio título. */
      label: 'Dónde se ve',
      kind: 'Checklist',
      shows: [
        { text: 'su página {path}', path: '/{slug}' },
        { text: 'el índice {path}', path: '/checklists' },
        { text: 'el menú Dofus' },
      ],
    },
    tabs: {
      steps: {
        label: 'Pasos',
        description:
          'Los pasos en el orden en que se juegan. Abre uno y mira a la derecha de su texto cómo queda en la web.',
      },
      prerequisites: {
        label: 'Antes de empezar',
        description: 'Lo que hay que tener hecho antes del paso 1.',
      },
      card: {
        label: 'Ventana del índice',
        description: 'Cómo sale esta checklist en el índice /checklists.',
      },
      settings: {
        label: 'Ajustes',
        description: 'Lo que cambia poco. Lo técnico está plegado abajo.',
      },
    },
    settingsTechnical: 'enlace a Squarespace',
    stepRelationTab: 'Relación con otros pasos',
    stepRelationDescription:
      'Las misiones que este paso deja a medias o hace avanzar, y los pasos donde se terminan.',
    relationNote: {
      title: 'Misiones que siguen en otro paso.',
      text:
        'Se eligen de la lista, por número y nombre. Por ejemplo: este paso deja «El alegre ' +
        'retirado» a medias y se termina en el paso 11.',
    },
    kindCards: {
      steps: {
        help: 'Pasos en orden con misiones, objetos y jefes. Nebuloso, Silvestre, Hielos.',
      },
      souls: {
        help: 'Una lista de monstruos que capturar, sacada de una misión. Ocre.',
      },
    },
    ambienceCards: {
      egg: { help: 'Lo normal. También si lo dejas sin tocar.' },
      snow: { help: 'Copos cayendo.' },
      forest: { help: 'Un bosque de noche.' },
      theme: { help: 'Cambian con el tema que elige el visitante.' },
    },
    stepPreview: {
      label: 'Así se verá',
      empty: 'Escribe el texto del paso y aquí lo verás.',
      step: (n: number) => `Paso ${n}`,
      text: 'Texto de la guía',
      quests: 'Misiones',
      closesAt: (n: number) => `se cierra en el ${n}`,
      quest: (id: number) => `Misión #${id}`,
      tip: 'Consejo.',
      must: 'Hay que hacerlo.',
      includes: 'Incluye:',
    },
    guideNeeds: {
      title: 'Lo que piden las guías',
      automatic:
        'Sale solo en la página. Añade una fila solo para cambiarlo: otro paso, otra cantidad, una nota, otra opción, algo que ninguna guía pide o algo que no debe salir.',
      byHand:
        'En esta checklist todavía no sale solo: añade una fila por cada objeto, con su cantidad.',
      noQuests: 'Añade misiones en «Misiones y logros» y aquí verás lo que piden sus guías.',
      loading: 'Cargando lo que piden las guías…',
      noGuide: 'Sin guía publicada',
      nothing: 'No pide objetos',
      item: (quantity: number, name: string, held: boolean) =>
        `${quantity} × ${name}${held ? ' (se conserva)' : ''}`,
      retry: 'Reintentar',
      signIn: 'Inicia sesión en el panel.',
      invalid: 'Esas misiones no valen.',
      failed: 'No se pudo cargar lo que piden las guías.',
    },
  },
  admin: {
    nameDescription: 'El nombre de la checklist, como sale en su página y en el menú.',
    soulOverridesDescription:
      'Opcional. Para un alma de esta lista con la mazmorra, la subzona o la región mal, o que ' +
      'no debe salir. Lo que dejes vacío sale de los datos del juego. El nombre, el nivel y la imagen se ' +
      'corrigen en el monstruo, en «Corrección de Torre».',
    ambienceDescription:
      'Las partículas detrás de la página. Vacío o sin tocar: motas del color de su Dofus.',
    kindDescription:
      'Pasos de una guía, como el Silvestre, o las almas que pide una misión, como el Ocre.',
    soulsQuestDescription:
      'La misión cuyas almas se marcan («La eterna cosecha»). Las almas salen de sus objetivos y de sus monstruos: no se escriben aquí.',
    slugDescription: 'La de la checklist, la misma que en tu web: checklist-nebuloso.',
    stateDescription:
      'Publicada: se ve y se puede abrir. En preparación: sale en el menú sin página propia y ' +
      'enlaza a la checklist de Squarespace. Lo decides tú; la importación no lo cambia. ' +
      'Además, pulsa «Publicar cambios» arriba para que lo que cambies salga en la web.',
    orderDescription: 'Su lugar en la lista de checklists: la 1 sale primero.',
    descriptionDescription:
      'Una frase para el índice y el menú. Sin cifras de pasos ni de misiones: cambian.',
    dofusGuideDescription: 'La guía de su Dofus: de ella salen el huevo y el color de la página.',
    card: {
      description:
        'Cómo sale la checklist en el índice: la zona que se ve por su ventana y su personaje. Las ' +
        'que ya tienen su dibujo a medida no usan la escena ni el PNJ de aquí.',
      scene: 'La zona del fondo. Mejor una imagen apaisada: se recorta por los lados.',
      npc: 'Su personaje, de cuerpo entero y con el fondo transparente.',
      color:
        'El color de la página de la checklist, en hexadecimal (#c3b1f5). Vacío: el de la guía de ' +
        'su Dofus.',
      crown:
        'Para una checklist sin guía de Dofus, como el rush. El primero la representa al importar ' +
        'tu progreso.',
    },
    teaser: {
      indexDescription:
        'Lo del índice de checklists que no es de ninguna checklist. La ventana de cada una se ' +
        'cambia en su checklist, en «Ventana del índice».',
      description:
        'La última ventana del índice, a oscuras y con el huevo en silueta: la siguiente checklist ' +
        'que preparas. No enlaza a ninguna parte.',
      enabled: 'Desmárcalo para quitarla del índice.',
      label: 'Lo que va sobre el nombre: «En camino».',
      text: 'El nombre: «???», o el del Dofus si ya quieres anunciarlo.',
      scene: 'La zona de fondo; sale en gris y oscurecida.',
      egg: 'El huevo; sale como una silueta negra.',
    },
    legacyHrefDescription:
      'La checklist en Squarespace mientras esta no esté lista. Deja de usarse al publicarla.',
    prerequisitesDescription: 'Lo que hay que tener antes de empezar, por grupos.',
    prerequisitesIntroDescription: 'El texto sobre las listas de prerrequisitos.',
    prerequisiteKeyDescription:
      'Guarda lo que cada persona marcó en esta fila. Se escribe al crear la fila y luego ' +
      'queda fija: otra clave borraría esas marcas. Hazla corta y sin espacios, como llegada-cania.',
    stepsDescription: 'Los pasos de la guía, en tu orden.',
    stepIdDescription:
      'Guarda el progreso de cada persona en este paso. Se crea al guardar y no cambia.',
    stepIdCopyLabel: 'el identificador del paso',
    segmentsDescription:
      'El texto del paso, por tramos y en orden. Cada tramo tiene un tipo que cambia cómo se ve: ' +
      '«Dejar una misión a medias» dice hasta dónde avanzar una misión; «Terminar misiones ' +
      'pendientes» termina las que otros pasos dejaron a medias. El nombre entre «» de una misión, un ' +
      'logro o una página publicada sale con su enlace. Para enlazar una checklist, escribe ' +
      '«checklist» justo delante: checklist del «Dofus Ocre».',
    segmentGuideDescription:
      'Para una misión que no está en los datos del juego, como «Misión: Hablar con el dios Xelor»: el ' +
      'texto del tramo enlaza esta guía. Sin publicar, el texto sale sin enlace.',
    segmentQuestDescription:
      'La misión que se deja a medias. Déjala vacía si el tramo solo avisa y ninguna misión para aquí.',
    segmentQuestRequired: 'Elige la misión que se deja a medias',
    stopLaterDescription:
      'Márcalo si esta misión no la termina el paso que cierra este, sino uno posterior que también la lleva.',
    stopLineDescription:
      'El texto de la parada dentro de la misión, si no es el del tramo. Vacío: el del tramo.',
    stopResumeLineDescription:
      'El texto dentro de la misión cuando el paso se resuelve en sí mismo, si no es el de su tramo «Terminar misiones pendientes».',
    stopMoreDescription:
      'Otras misiones u objetivos donde para este mismo texto, cuando son varios.',
    stopObjectiveDescription:
      'La línea roja va justo antes de este objetivo: se hacen los anteriores y este se deja para después.',
    stopObjectiveRequired: 'Elige el objetivo antes del que hay que parar',
    stopObjectiveInvalid: 'Elige uno de los objetivos de la misión',
    stopObjectiveOutOfRange: (count: number) =>
      `Esta misión tiene ${count} objetivos: elige uno del 1 al ${count}`,
    questWithoutObjectives:
      'Esta misión no tiene objetivos guardados todavía: refresca los datos del juego',
    closesDescription: 'Los pasos cuyas misiones termina este tramo.',
    stepClosesDescription:
      'Los pasos cuyas misiones termina este paso sin un tramo «Terminar misiones pendientes». ' +
      'Con ese tramo, van en él.',
    stepUpdatesDescription:
      'Los pasos cuyas misiones avanza este sin terminarlas. En ellos sale «Se retoma en el paso N».',
    stepRefUnknown: (stepId: string) =>
      `Ningún paso de esta checklist tiene el identificador ${stepId}`,
    noteDescription: 'Una nota del paso, aparte de su texto.',
    achievementOnDescription: 'Las misiones del logro que se hacen en este paso: 1, 2…',
    questNoteDescription: 'Una nota corta junto a la misión.',
    questLabelDescription:
      'Para una fila que vale con cualquiera de varias misiones («Misión de clase»): el nombre que sale en lugar del de la misión.',
    questAlternativesDescription:
      'Las demás misiones que también valen para esta fila, como la de cada clase o alineamiento. La fila queda hecha con cualquiera.',
    completedByDescription:
      'Misiones que el juego termina solas al terminar otras, como «Bienvenido a Frigost». Salen hechas sin marcarlas.',
    completedByByDescription: 'Las misiones que, terminadas todas, terminan esta.',
    optionalDoneByDescription: 'El paso que termina esta misión opcional, si la termina otro paso.',
    needQuestsDescription: 'Las misiones que piden este objeto.',
    stepNeedQuestsDescription:
      'Las misiones que piden este objeto. Vacío: las del paso. Lo que diga esta fila vale en lugar de lo que piden sus guías.',
    stepNeedsDescription: 'Los objetos que escribes tú. Arriba se ve lo que piden las guías.',
    needQuantityDescription:
      'Vacía: la que piden las guías de sus misiones, si salen solas en esta checklist; si no, una.',
    needHiddenDescription: 'Márcalo para que el objeto no salga, aunque lo pida la guía.',
    needItemDescription:
      'El objeto del juego. Si no es un objeto (kamas, un hechizo), deja el texto.',
    needLabelDescription:
      'Lo que se necesita, cuando no es un objeto del juego: «Kama», un hechizo…',
    needItemOrLabel: 'Elige un objeto del juego o escribe qué se necesita',
    needCategoryDescription:
      'El grupo en el que sale en «Necesitarás». Empieza en Recursos; vacío, sale en «Otros».',
    needCountsInTotalDescription:
      'Desmárcalo si sale en el paso pero no cuenta en los totales de lo que hay que reunir.',
    needAlternativesDescription:
      'Otras opciones que valen en lugar de esta, cada una con su cantidad: «Pandaburg o Pandapils».',
    needGroupDescription:
      'Un grupo dentro de su categoría, como «Misión opcional». Vacío: sin grupo.',
    needReusableDescription:
      'Márcalo si se conserva tras usarlo: en los totales cuenta la mayor cantidad, no la suma.',
    prerequisiteNotesDescription:
      'Avisos sobre los prerrequisitos, como empezar el Dofus Ocre cuanto antes.',
    prerequisiteNeedsDescription: 'Los objetos que piden los prerrequisitos.',
    needPrerequisiteDescription:
      'La clave del prerrequisito en el que se gasta, como l11. Al marcarlo, el objeto deja de faltar.',
    needPrerequisiteUnknown: (key: string) => `Ningún prerrequisito tiene la clave ${key}`,
    iconDescription: 'El icono del paso: la recompensa de su logro, su jefe o el icono del logro.',
    figureDescription:
      'La imagen del paso: un PNJ o una imagen subida. Si pones las dos, se ve tu imagen.',
    figureNameDescription:
      'Opcional. Si lo dejas vacío, se usa el nombre del PNJ o el texto alternativo de la imagen.',
    figureRoleDescription: 'Qué papel tiene, como «Inicia el paso».',
    bossesDescription: 'Los jefes que hay que vencer en el paso.',
    capturesDescription:
      'Los jefes cuya alma se captura en este paso para el Dofus Ocre. El paso enseña la piedra de alma que hace falta y una casilla que también marca el alma en la checklist del Ocre. Ponlos solo donde se pasa la mazmorra. Un monstruo que el Ocre no pide no sale.',
    stepDofusDescription:
      'Los Dofus que se consiguen al completar este paso, por su guía. Forman el camino de Dofus de la checklist.',
    bannerDescription: 'La imagen de cabecera del paso, normalmente el mapa donde empieza.',
    stepTitleDescription:
      'Opcional: el nombre del paso en la lista y arriba del paso. Vacío, sale solo del texto: el ' +
      'nombre del logro que cita o, si no cita ninguno, su primera frase. Escribirlo aquí no ' +
      'cambia el texto.',
    zoneDescription:
      'La zona del paso en la lista, como «Anutropía». Agrupa los pasos: no tiene por qué ser donde empiezan sus misiones.',
    sectionDescription:
      'Si con este paso empieza un tramo de la lista, como «Nivel 1 a 20 · Incarnam», escribe su título. Los pasos siguientes van en ese tramo hasta el próximo paso con título. Si mueves el paso, su tramo empieza donde lo dejes. Vacío: el paso sigue en el tramo de antes.',
    sectionTitleDescription: 'El título del tramo en la lista de pasos.',
    sectionIntroDescription: 'Opcional: una frase bajo el título, para todo el tramo.',
  },
} as const

/** La página de una checklist, /<slug> (prototipo A, tmp/mockups/checklist-a). */
export const checklistPageStrings = {
  /** El camino de Dofus del rush: la cabecera y la fila de la franja. */
  road: {
    title: 'Dofus del camino',
    next: 'Siguiente Dofus: ',
    at: (n: number) => `, en el paso ${n}.`,
    done: 'Camino terminado: ',
    last: (many: boolean) => (many ? ' fueron los últimos.' : ' fue el último.'),
    and: ' y ',
    stop: (names: string[], n: number) => `${names.join(' y ')}, paso ${n}`,
  },
  /** «Checklist del Dofus Nebuloso»; un nombre que ya empieza por «Checklist» va tal cual. */
  title: (name: string) => (/^checklist\b/i.test(name.trim()) ? name : `Checklist del ${name}`),
  /**
   * Una checklist de almas se llama por su nombre («Almas del Ocre»), salvo con el de su Dofus:
   * «Checklist del Dofus Ocre», para no llamarse como la guía de ese Dofus.
   */
  soulsTitle: (name: string) => (/^dofus\b/i.test(name.trim()) ? `Checklist del ${name}` : name),
  lead: 'La guía de Torrente Arcano, paso a paso, con sus misiones y objetivos.',
  index: 'Guías de Dofus',
  windowLabel: 'Checklist',
  tabsLabel: 'Partes de la checklist',
  tabs: { diary: 'Diario', prerequisites: 'Prerrequisitos', items: 'Objetos' },
  search: 'Buscar paso por número o texto',
  /** El texto de ejemplo cuando el largo no cabe en el campo (el móvil, UX-17). */
  searchShort: 'Buscar paso',
  searchLabel: 'Buscar un paso por número o texto',
  stepsLabel: 'Pasos',
  stepPrefix: (n: number) => `Paso ${n}: `,
  retry: 'Reintentar',
  stepLate: 'El paso no terminó de cargar. Recarga la página para intentarlo otra vez.',
  guideText: 'Texto de la guía',
  /** Lo que dice el lector de pantalla del icono delante de una misión o un logro citados. */
  mentionKind: { quest: 'Misión', achievement: 'Logro' },
  legendStop: 'Hasta dónde llegar',
  legendResolve: 'Lo que se resuelve',
  closedIn: (n: number) => `se cierra en el ${n}`,
  closes: (n: number) => `cierra el ${n}`,
  /** En la fila de la lista, todos en una línea: «cierra el 46», «cierra 72, 73, 85 y 86». */
  closesAll: (steps: number[]) =>
    steps.length === 1
      ? `cierra el ${steps[0]}`
      : `cierra ${steps.slice(0, -1).join(', ')} y ${steps.at(-1)}`,
  updates: (n: number) => `avanza el ${n}`,
  resumedIn: (n: number) => `se retoma en el ${n}`,
  note: 'Nota de la checklist.',
  needs: 'Necesitarás',
  /** Entre las opciones de una fila de Necesitarás: «Pandaburg o Pandapils». */
  needOr: 'o',
  prerequisiteNeeds: 'Objetos para los prerrequisitos',
  /** El enlace de un prerrequisito a la guía o la página de logro que nombra. */
  prerequisiteGuide: 'Guía',
  prerequisiteOptional: 'Opcional',
  prerequisiteNotes: 'Antes de empezar',
  /** El nivel que pide un prerrequisito, del final de su texto («Campesino nivel 100»). */
  prerequisiteLevel: (level: string) => `Nivel ${level}`,
  /** Para qué prerrequisito es un objeto de los prerrequisitos. */
  prerequisiteFor: (text: string) => `Para «${text}»`,
  /** Un Dofus que da un paso anterior. */
  givenIn: (step: number) => `Lo consigues en el paso ${step}`,
  /** Una opción de «Necesitarás» cuyo objeto se borró de la base. */
  unknownItem: 'Un objeto que ya no existe',
  bosses: 'Jefes',
  captures: 'Almas para el Dofus Ocre',
  /** Delante del enlace a la checklist del Ocre, que lleva su nombre. */
  capturesHowto:
    'Equípate la piedra antes del combate. El alma que marques aquí también queda marcada en la checklist del',
  quests: 'Misiones',
  questsHowto:
    'El nombre de cada misión abre su guía de Torrente Arcano, con adónde ir y qué hacer.',
  noQuests: 'Este paso no tiene misiones.',
  questLevel: (level: number) => `Niv. ${level}`,
  questKinds: { optional: 'Opcional', take: 'Solo tomarla' },
  /** Una fila que vale con cualquiera de varias misiones («Misión de clase»). */
  questAnyOf: (n: number) => `Vale con cualquiera de sus ${n} misiones`,
  guideTitle: 'Guía de Torrente Arcano',
  previous: 'Paso anterior',
  next: 'Paso siguiente',
  close: 'Cerrar el paso',
  totalsIntro: 'Todo lo que piden los pasos, sumado. Lo que solo hace falta tener no cuenta.',
  /** Sin JavaScript, el enlace a la página de Objetos. */
  totalsOpen: 'Ver los objetos',
  totalsLate: 'Los objetos no terminaron de cargar. Recarga la página para intentarlo otra vez.',
  /** Dónde se pide un objeto de Objetos; el 0 son los prerrequisitos. */
  totalsSteps: (steps: number[]) => {
    const own = steps.filter((n) => n > 0)
    const list =
      own.length === 0
        ? ''
        : own.length === 1
          ? `paso ${own[0]}`
          : `pasos ${own.slice(0, -1).join(', ')} y ${own.at(-1)}`
    const text = steps.includes(0) ? (list ? `Prerrequisitos y ${list}` : 'Prerrequisitos') : list
    return text.charAt(0).toUpperCase() + text.slice(1)
  },
  otherNeeds: 'Otros',
  /** Lo que nombra un objetivo de DofusDB cuando no tenemos su nombre. */
  unnamed: objectiveStrings.unnamed,
  credit:
    'Guía original de Torrente Arcano. Texto reproducido tal cual; misiones e iconos vía dofusdude.',
  seoDescription: (name: string) =>
    `La checklist del ${name}: los pasos de la guía de Torre con sus misiones y objetivos y lo que necesitas.`,
} as const

/** La página de una checklist de almas, el Ocre (src/components/checklist/SoulsParts.tsx). */
export const soulsStrings = {
  lead: 'Las almas que pide «La eterna cosecha», una a una, hasta el Dofus Ocre.',
  bosses: 'Jefes',
  archis: 'Archis',
  stage: (n: number, kind: string) => `Etapa ${n} · ${kind}`,
  noRegion: 'Sin región',
  noZone: 'Sin zona',
  groupBy: 'Agrupar',
  byStage: 'Por etapa',
  byRegion: 'Por región',
  /** Lo que se lee detrás de «Por región» sin Premium, junto a su candado. */
  byRegionPremium: ', de Premium',
  /** /api/regiones no contestó: se sigue por etapa. */
  regionsFailed: 'No se pudo cargar la vista por región. Inténtalo otra vez.',
  typeLabel: 'Tipo de alma',
  types: { all: 'Todas', boss: 'Jefes', archi: 'Archis' },
  search: 'Alma, mazmorra, zona, región o nivel',
  searchLabel:
    'Buscar un alma por su nombre, su mazmorra, su zona, su región o su nivel (un número, o un rango como 100-150)',
  stagesLabel: 'Etapas',
  regionsLabel: 'Regiones',
  otherStages: 'Otras etapas',
  otherRegions: 'Otras regiones',
  prev: 'Anterior',
  next: 'Siguiente',
  of: 'de',
  stageNumber: (key: string) => `Etapa ${key}`,
  stageComplete: (key: string) => `¡Etapa ${key} completa!`,
  stageOwned: (key: string) => `Ya tienes todas las almas de la etapa ${key}.`,
  regionOwned: 'Ya tienes todas las almas de esta región.',
  allComplete: '¡Tienes todas las almas!',
  hideDone: 'Ocultar las que tengo',
  /** Con un espacio que no parte: el número no baja solo a otra línea. */
  level: (level: number) => `Nv.\u00a0${level}`,
  unit: 'almas',
  groupCount: (done: number, total: number) => `${done}/${total}`,
  souls: (n: number) => `${n} ${n === 1 ? 'alma' : 'almas'}`,
  barLabel: (name: string) => `Progreso de ${name}`,
  empty: 'Ningún alma coincide con la búsqueda.',
  results: (query: string) => `Resultados de «${query}»`,
  copy: (name: string) => `Copiar «${name}»`,
  copied: (name: string) => `Copiado: ${name}`,
  copyFailed: (name: string) => `No se pudo copiar. Busca «${name}» en el juego.`,
  listLabel: 'Almas',
} as const

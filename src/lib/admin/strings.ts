// Textos del panel de Payload que no son de una colección: los grupos del menú, las
// palabras de Payload que cambiamos, la marca, la dirección en la web y las etiquetas de
// las filas. Escritos para Torre, de tú y sin jerga. Un segundo idioma sería traducir este
// módulo.

import { TORRE_TIME_ZONE } from '../content-date/time-zone'

/** El dominio que Torre conoce: la dirección en la web se enseña con él. */
export const SITE_HOST = 'torrentearcano.com'

/** Las colecciones de DofusDB lo dicen en su línea: no se escriben a mano. */
const readOnly = (text: string) => `${text} De solo lectura: lo pone al día un script.`
/** Las que Torre corrige: de DofusDB, salvo su «Corrección de Torre». */
const correctable = (text: string) => `${text} Solo editas su «Corrección de Torre».`

export const panelStrings = {
  /** Los selectores de pasos y de objetivos de una checklist (A-19). */
  pickers: {
    missingStep: 'Un paso que ya no existe',
    emptyObjective: 'Objetivo sin texto',
    chooseStep: 'Elige un paso',
    chooseSteps: 'Elige los pasos',
    chooseObjective: 'Elige el objetivo',
    questFirst: 'Elige antes la misión.',
    loading: 'Cargando los objetivos de la misión…',
    noObjectives: 'Esta misión no tiene objetivos guardados todavía.',
    failed: 'No se pudieron cargar los objetivos de la misión.',
    retry: 'Reintentar',
    staleObjective: (n: number) => `Objetivo ${n}, que ya no está en la misión`,
    questCleared: 'Sin misión, este objetivo ya no vale: quítalo.',
  },
  /** Las pestañas de un paso de una checklist (A-18). */
  stepTabs: {
    text: 'Texto',
    quests: 'Misiones y logros',
    needs: 'Necesitarás',
    images: 'Imágenes',
  },
  /** El esquema de los pasos de una checklist, para reordenarlos (A-18). */
  stepOutline: {
    label: 'Orden de los pasos',
    help:
      'Sube o baja cada paso con sus flechas o, con el paso elegido, con Alt y las flechas ' +
      '(Alt con Inicio o Fin lo lleva al principio o al final). Cada paso guarda su progreso ' +
      'al moverlo. Pulsa «Guardar» para quedarte con el orden nuevo.',
    up: (n: number) => `Subir el paso ${n}`,
    down: (n: number) => `Bajar el paso ${n}`,
    moved: (from: number, to: number) => `El paso ${from} es ahora el ${to}.`,
  },
  /**
   * Una línea por colección, arriba de su lista (payload.config.ts, withPanelDescriptions).
   * La guía del panel las repite en «Qué hay en cada parte».
   */
  collections: {
    'quest-guides': 'Tus guías de misiones: una por misión, con sus pasos, combates y vídeo.',
    'achievement-pages':
      'Una página por logro: tu entrada, las misiones en orden y lo que necesitas en total.',
    'achievement-groups':
      'Los metalogros que agrupan logros en /metalogros. No tienen página propia: abren su panel.',
    'dofus-guides':
      'Una guía por Dofus: lo que pide, los logros y misiones que lo dan y su checklist.',
    checklists:
      'Las checklists paso a paso de cada Dofus. El progreso de cada visitante va por paso.',
    pages:
      'Las páginas sueltas: emotes, cómo llegar a un sitio y los textos legales, con los ' +
      'bloques de las guías.',
    'class-pages':
      'Una página por clase: sus builds de PVM y PVP y su guía, si la escribes. Mientras no ' +
      'tenga página aquí, el menú lleva a tu web antigua.',
    'dungeon-pages':
      'Una página por mazmorra: los monstruos, el jefe y tus consejos. Mientras no tenga ' +
      'página aquí, el menú lleva a tu web antigua.',
    media: 'Todas las imágenes: las que subes tú y las del juego, que llegan solas.',
    quests: correctable(
      'Las misiones del juego, con sus etapas y recompensas. Las eliges en tus guías.',
    ),
    items: correctable(
      'Los objetos del juego, con su icono. Los eliges en «Necesitarás» y en los Dofus.',
    ),
    monsters: correctable(
      'Los monstruos del juego, con su imagen. Los eliges en los bloques de combate.',
    ),
    dungeons: correctable(
      'Las mazmorras del juego y sus jefes. Las eliges en las notas de las guías.',
    ),
    npcs: correctable('Los PNJ del juego que dan misiones o salen en ellas, con sus dibujos.'),
    subareas:
      'Las zonas del juego, con su área. Solo editas su fondo, que sale detrás de sus guías ' +
      'y logros.',
    'achievement-categories': readOnly(
      'Las categorías de logros del juego, como «Astrub» o «Eventos».',
    ),
    'almanax-days': readOnly('El bonus y la ofrenda de cada día del Almanax, un año por delante.'),
    achievements: correctable('Los logros del juego. Cada página de logro enlaza uno.'),
    'game-data-refreshes':
      'Cada vez que se trajeron los datos del juego: cuándo, quién y cómo acabó.',
    redirects:
      'Las direcciones viejas que llevan a la nueva. Se crean solas cuando publicas una ' +
      'página con otra dirección.',
    users: 'Las cuentas que pueden entrar en este panel.',
    'beta-testers':
      'Los correos que pueden crear cuenta y entrar en la web mientras la beta está cerrada.',
  },
  /**
   * La «Guía del panel» (A-14, src/components/admin/PanelGuide.tsx), de tú y con palabras
   * sencillas. BORRADOR: Torre lo revisa antes de darlo por bueno.
   */
  guide: {
    title: 'Guía del panel',
    intro:
      'Lo básico para escribir y publicar sin miedo a romper nada. Si algo sale mal, ' +
      '«Versiones» lo deshace.',
    contents: 'En esta guía',
    /** Los casos de «En preparación» que la guía enumera (preparingOnSite). */
    preparingCases: [
      { label: 'Un logro', key: 'achievement-pages' },
      { label: 'Un metalogro', key: 'achievement-groups' },
      { label: 'Una guía de Dofus', key: 'dofus-guides' },
      { label: 'Una checklist con dirección en la web antigua', key: 'checklistsLegacy' },
      { label: 'Una checklist sin ella', key: 'checklists' },
      { label: 'Una página con enlace en Squarespace', key: 'pagesLegacy' },
      { label: 'Una página sin él', key: 'pages' },
    ] as const,
    /** Bajo «Qué hay en cada parte»: qué cuenta tiene quien lee. Sin papel cuenta como editor. */
    yourRole: (role: string | null | undefined) =>
      `Tu cuenta es de ${role === 'admin' ? 'administrador' : 'editor'}.`,
    sections: [
      {
        id: 'borradores',
        title: 'Borradores: guardar sin que se vea',
        paragraphs: [
          '«Guardar borrador» guarda lo que escribiste, pero la web sigue enseñando lo de antes. ' +
            'Guarda tantas veces como quieras.',
          'Una página nueva empieza como borrador: nadie la ve hasta que la publicas.',
          'Una guía de misión nueva ya trae sus pasos, cada uno con un texto y dos capturas: solo ' +
            'tienes que pegar lo que preparaste. Si te faltan pasos, añade más. Los pasos, textos ' +
            'y capturas que dejes vacíos desaparecen al publicar; en el borrador siguen ahí.',
          'En «Pendiente», la portada del panel, tienes la lista de borradores a medias.',
        ],
      },
      {
        id: 'publicar',
        title: 'Publicar: que salga en la web',
        paragraphs: [
          '«Publicar cambios» manda a la web lo que tienes en pantalla. Tarda unos segundos en ' +
            'verse.',
          'Arriba a la derecha, «En la web» te dice en una línea qué ve un visitante: «En la ' +
            'web: visible», «Tienes cambios sin publicar» o por qué no se ve.',
          'Para ver cómo queda antes de publicar, pulsa el botón del ojo: la vista previa enseña ' +
            'tu borrador como Móvil, Tableta o Escritorio. Solo la ves tú.',
          `«Dirección en la web» es el final del enlace: ${SITE_HOST}/aprendizaje-escudero. ` +
            'Solo minúsculas sin tildes, cifras y guiones.',
          'En una página ya publicada, mejor no cambiarla: los enlaces que la gente guardó dejarían ' +
            'de funcionar.',
        ],
      },
      {
        id: 'en-preparacion',
        title: '«Visible en la web» y «En preparación»',
        paragraphs: [
          'Los logros, los metalogros, las guías de Dofus, las checklists y las páginas tienen ' +
            'además «Visible en la web».',
          'Publicada: se abre. En preparación: cómo sale en la web depende de lo que sea, y lo ' +
            'dice la línea «En la web» de cada página:',
          'Para que una página se abra hacen falta las dos cosas: «Visible en la web» en ' +
            'Publicada y «Publicar cambios».',
        ],
      },
      {
        id: 'misiones-de-un-logro',
        title: 'Las misiones de un logro: pasos, «a elegir» y vías',
        paragraphs: [
          'En la pestaña «Misiones» de un logro ves sus misiones en orden, como pasos. Cada una ' +
            'dice si tiene guía; si no, «Crear guía» abre una guía nueva con esa misión ya elegida.',
          '«Misiones a elegir» es un paso en el que el jugador hace solo una de varias misiones, ' +
            'como la misión de su clase.',
          'Algunos logros tienen caminos distintos, como El monárquico (Traidor o No traidor). ' +
            'Activa «El logro se divide en vías» y escribe el nombre de cada vía. Desde «Aquí el ' +
            'logro se divide», cada columna es una vía: si una misión está en la equivocada, ' +
            'pulsa ⇄. Antes de la división, todos hacen las mismas misiones.',
          'Al elegir una misión, cada una dice su nivel, su zona y su logro, para no confundir ' +
            'dos con el mismo nombre. En una guía, la tarjeta de arriba dice en qué paso y en qué ' +
            'vía de su logro va su misión.',
        ],
      },
      {
        id: 'cada-formulario',
        title: 'Cada formulario: qué es y dónde se ve',
        paragraphs: [
          'Arriba de cada página tienes una tarjeta que dice qué es y dónde sale en la web, con ' +
            'enlaces. Cada pestaña dice en una línea qué se escribe en ella, y lo que casi nunca ' +
            'tocas (enlaces de la web antigua, datos en bruto) está plegado al final en «Datos ' +
            'técnicos».',
          'Lo visual se ve mientras escribes: el paso de una checklist en «Así se verá», la ' +
            'tarjeta del índice, la tarjeta de una guía de Dofus o de un metalogro y cómo sale una ' +
            'página en Google.',
          'En una checklist, el texto de cada paso va en trozos. «Dejar una misión a medias» la ' +
            'avanza hasta un objetivo y para; «Terminar misiones pendientes» acaba las que otros ' +
            'pasos dejaron así. «Relación con otros pasos» dice qué pasos siguen sus misiones.',
          'En una guía de Dofus, «Cómo se consigue» son los logros y misiones que lo dan. Un logro ' +
            'puede enseñar las misiones de su página o las que elijas tú; «Grupo de logros» junta ' +
            'varios bajo un título.',
          'Cuando una opción cambió de nombre, sale «Antes: …» con el nombre viejo, para que la ' +
            'encuentres.',
        ],
      },
      {
        id: 'datos-del-juego',
        title: 'Datos del juego: llegan solos',
        paragraphs: [
          'Las misiones, los objetos, los monstruos, las mazmorras, los PNJ, las zonas y los ' +
            'logros vienen del juego. No se escriben aquí: los eliges en los campos de tus guías.',
          'Se ponen al día con un proceso aparte, no desde el panel. Si ves un dato mal (un ' +
            'nombre, un nivel o una imagen), búscalo por su nombre en su lista y corrígelo en ' +
            '«Corrección de Torre», arriba del todo. Lo que escribas gana en todas las páginas ' +
            'donde sale, y el proceso nunca lo toca. «Ocultar en la web» lo quita de todas.',
          'Para encontrar lo que ya corregiste, filtra la lista por «Corregido por Torre». El ' +
            'resto del dato no se cambia: es el del juego.',
          'En las guías y los logros, lo vacío se rellena con los datos del juego al crearlos o al cambiar ' +
            'su misión o su logro. Lo que escribas tú no lo pisa nadie, y lo que vacíes se queda ' +
            'vacío. Una nota bajo el campo, o al principio del formulario, te dice de dónde viene.',
          'Para volver a copiar lo vacío, pulsa «Rellenar con datos del juego» bajo la misión o el ' +
            'logro y luego guarda. Solo rellena lo vacío: lo escrito se queda como está.',
        ],
      },
      {
        id: 'imagenes',
        title: 'Imágenes',
        paragraphs: [
          'Sube una imagen desde «Imágenes» o directamente en el campo de una guía. Sube el ' +
            'original: la web hace sola las versiones pequeñas y ligeras.',
          'Escribe siempre el texto alternativo: describe lo que se ve, para quien no puede ver ' +
            'la imagen y para Google. Sin «imagen de…».',
          'Los iconos de objetos y los dibujos de monstruos y PNJ ya llegan solos: no hace ' +
            'falta subirlos.',
        ],
      },
      {
        id: 'versiones',
        title: 'Versiones: tu botón de deshacer',
        paragraphs: [
          'Cada vez que guardas o publicas, el panel guarda una copia. Las ves en la pestaña ' +
            '«Versiones» de cada página: las 50 últimas.',
          'Para volver atrás, abre una versión antigua y pulsa «Restaurar esta versión». Después ' +
            'publica si quieres que salga en la web.',
          '«Revertir a la versión publicada», junto al estado de arriba, tira los cambios sin ' +
            'publicar y vuelve a lo que está en la web.',
          'Borrar, en cambio, no se deshace. Por eso el panel no deja borrar una imagen o un logro ' +
            'que sale en otras páginas, y te dice dónde sale.',
        ],
      },
      {
        id: 'partes',
        title: 'Qué hay en cada parte',
        paragraphs: [
          'El menú de la izquierda va por tareas: en «Escribir» está tu contenido (lo menos usado, ' +
            'en «Más páginas»); en «Recursos», las imágenes y los datos del juego, plegados; ' +
            'abajo, los ajustes y esta guía. Cada lista empieza con una línea que dice qué guarda.',
          'Pulsa «Buscar en el panel», arriba del menú, o Ctrl K (⌘ K en Mac) desde cualquier ' +
            'pantalla, y escribe parte del nombre: salen logros, guías, metalogros, guías de ' +
            'Dofus, checklists y páginas, y también las misiones de tus logros que aún no tienen ' +
            'guía.',
          'Muévete con las flechas y abre con Enter. Abajo tienes atajos para crear una guía o ' +
            'un logro nuevo.',
          'Hay dos tipos de cuenta. Editor: crea, edita y publica, y borra las guías que hizo a ' +
            'mano. Administrador: además borra lo importado y las imágenes, cambia el orden y los ' +
            'enlaces con los datos del juego, y gestiona las cuentas.',
        ],
      },
    ] satisfies { id: string; title: string; paragraphs: string[] }[],
  },
  /** Los grupos del menú y del panel de control, en este orden. */
  groups: {
    content: 'Contenido',
    media: 'Imágenes',
    gameData: 'Datos del juego',
    settings: 'Ajustes',
  },
  /** El título de cada pestaña: «Guías de misiones · Torrente Arcano». */
  titleSuffix: ' · Torrente Arcano',
  brand: {
    top: 'Torrente',
    accent: 'Arcano',
    panel: 'Panel',
  },
  login: {
    welcome: 'Hola. Este es el panel de Torrente Arcano.',
    help: 'Entra con tu correo y tu contraseña para escribir y publicar tus guías.',
  },
  /** El texto del editor vacío. */
  editorPlaceholder: 'Escribe aquí. Pulsa / para añadir títulos, listas o imágenes.',
  /** La fecha de las listas y de la cabecera: 13 de noviembre de 2026, 11:08. */
  dateFormat: "d 'de' MMMM 'de' yyyy, HH:mm",
  slug: {
    label: 'Dirección en la web',
    required: 'Escribe la dirección de la página, como aprendizaje-escudero.',
    format:
      'La dirección solo admite minúsculas sin tildes, cifras y guiones sueltos, como ' +
      'aprendizaje-escudero.',
    preview: 'Se verá en',
    empty: 'Escribe la dirección para ver dónde se verá la página.',
  },
  /** El campo `state` de Torre: si la página se abre o sale «En preparación». */
  state: { label: 'Visible en la web' },
  /** La línea de la barra lateral que dice qué ve un visitante (A-16, PublishStatus). */
  publishStatus: {
    label: 'En la web',
    live: 'En la web: visible',
    changes: 'Tienes cambios sin publicar: la web sigue enseñando la versión publicada.',
    draft: 'No se ve en la web: es un borrador',
    draftDetail: 'Pulsa «Publicar cambios» cuando quieras que salga.',
    unsavedNew: 'No se ve en la web: aún no está guardada',
    unsavedNewDetail: 'Guárdala como borrador o pulsa «Publicar cambios».',
    unsaved: 'Lo que acabas de cambiar aún no está guardado.',
    trashed: 'No se ve en la web: está en la papelera',
    loading: 'Comprobando qué se ve en la web…',
    error: 'No se pudo comprobar qué se ve en la web.',
    /** Cómo sale en la web lo publicado «En preparación», según la colección (DESIGN.md). */
    preparing: {
      'achievement-pages': {
        text: 'En la web: sale apagado, sin página',
        detail:
          'Está En preparación: sale en su metalogro con esa etiqueta y sin enlace. Para que ' +
          'se abra, pon «Visible en la web» en Publicada y publica.',
      },
      'achievement-groups': {
        text: 'En la web: se abre solo si tiene logros publicados',
        detail:
          'Está En preparación: si alguno de sus logros está publicado, su panel se abre; si ' +
          'no, sale apagado. Pon «Visible en la web» en Publicada cuando esté listo.',
      },
      'dofus-guides': {
        text: 'En la web: el huevo sale apagado, sin página',
        detail:
          'Está En preparación: sale en el menú y en las guías de Dofus en gris, sin enlace. ' +
          'Para que se abra, pon «Visible en la web» en Publicada y publica.',
      },
      checklistsLegacy: {
        text: 'En la web: en el menú, lleva a la checklist de Squarespace',
        detail:
          'Está En preparación: su dirección y el menú llevan a la checklist de la web ' +
          'antigua. Cuando esté lista, pon «Visible en la web» en Publicada y publica.',
      },
      checklists: {
        text: 'En la web: en el menú, apagada y sin enlace',
        detail:
          'Está En preparación y sin dirección en la web antigua: sale en el menú sin enlace. ' +
          'Cuando esté lista, pon «Visible en la web» en Publicada y publica.',
      },
      pagesLegacy: {
        text: 'En la web: lleva a la página de Squarespace',
        detail:
          'Está En preparación: su dirección y los enlaces del sitio llevan a la página de la ' +
          'web antigua. Cuando esté lista, pon «Visible en la web» en Publicada y publica.',
      },
      sectionPagesLegacy: {
        text: 'En la web: el menú lleva a la página de Squarespace',
        detail:
          'Está En preparación: el menú lleva a esta página en la web antigua. Su página en ' +
          'esta web llega más adelante.',
      },
      sectionPages: {
        text: 'En la web: el menú lleva a tu web antigua',
        detail:
          'Está En preparación y sin «Enlace en Squarespace»: si el menú ya la tenía, sigue ' +
          'llevando a la de siempre; si no, no sale. Su página en esta web llega más adelante.',
      },
      pages: {
        text: 'En la web: no se abre',
        detail:
          'Está En preparación y sin enlace en Squarespace: su dirección no lleva a ningún ' +
          'sitio. Cuando esté lista, pon «Visible en la web» en Publicada y publica.',
      },
    },
  },
  /** El panel de control «Pendiente» (A-13, src/components/admin/Dashboard.tsx). */
  dashboard: {
    title: 'Pendiente',
    guide: '¿Dudas? Lee la guía del panel.',
    greeting: (name?: string | null) =>
      name?.trim()
        ? `Hola, ${name.trim()}. Esto es lo que tienes a medias.`
        : 'Esto es lo que tienes a medias.',
    shortcuts: 'Crear',
    create: {
      questGuide: 'Nueva guía de misión',
      dofusGuide: 'Nueva guía de Dofus',
      achievementPage: 'Nuevo logro',
      checklist: 'Nueva checklist',
      media: 'Subir una imagen',
    },
    drafts: 'Borradores sin publicar',
    draftsHelp: 'Guardados, pero aún no salen en la web. Ábrelos y pulsa «Publicar cambios».',
    draftsEmpty: 'No tienes borradores a medias.',
    neverPublished: 'Nunca publicada',
    changed: 'Cambios sin publicar',
    preparing: 'En preparación',
    preparingHelp:
      'Salen en la web apagadas, sin página. Cuando estén listas, ponlas en Publicada.',
    preparingEmpty: 'No queda nada en preparación.',
    seeAll: (total: number) => `Abrir la lista completa (${total})`,
    dofus: 'Guías de Dofus sin checklist',
    dofusHelp: 'Su página no enseña la tarjeta de la checklist: falta el enlace en «Checklist».',
    dofusEmpty: 'Todas las guías de Dofus enlazan su checklist.',
    dofusHint: (name: string) => `La checklist «${name}» ya apunta a este Dofus: pon su enlace.`,
    more: (shown: number, total: number) => `Y ${total - shown} más.`,
    recent: 'Cambios recientes',
    recentEmpty: 'Nadie ha cambiado nada todavía.',
    count: (total: number) => `(${total})`,
  },
  /** El selector de color junto a un hexadecimal (A-22, ColorField). */
  color: { pick: (label: string) => `Elegir ${label.toLowerCase()} con el selector` },
  /** Nombres para los controles de Payload que no los traen (A-21, a11y-fixes.ts). */
  a11y: {
    dragHandle: 'Mover la fila: arrástrala, o pulsa Espacio y usa las flechas',
    rowActions: 'Más acciones de la fila: mover, duplicar o quitar',
    clipboard: 'Copiar o pegar',
    documentActions: 'Más acciones de esta página',
    moreOptionsOf: (label: string) => `Más opciones de «${label}»`,
    moreOptions: 'Más opciones',
    selectAll: 'Elegir todas',
    selectRow: (title: string) => `Elegir ${title}`,
    selectThisRow: 'Elegir esta fila',
    text: 'Texto',
    select: 'Elegir',
    previewFrame: 'Vista previa de la página',
    locked: 'Otra cuenta está editando esta página',
    clearSelect: 'Vaciar el campo',
    editUpload: 'Editar esta imagen',
    removeUpload: 'Quitar esta imagen',
    previewWidth: 'Ancho de la vista previa, en px',
    previewHeight: 'Alto de la vista previa, en px',
  },
  /** Los tamaños de la vista previa en vivo (A-20). */
  livePreview: { mobile: 'Móvil', tablet: 'Tableta', desktop: 'Escritorio' },
  originalUrl: {
    label: 'Dirección en Squarespace',
    description: 'Dónde estaba en la web antigua. La pone la importación; no hace falta tocarla.',
  },
  media: {
    altDescription:
      'Opcional. Describe lo que se ve, para quien no puede ver la imagen y para Google: ' +
      '«Torre frente al PNJ Ganymede en Astrub». Vacío, en un bloque Imagen de una guía sale ' +
      'su pie o el título de la guía.',
    creditsDescription: 'Quién hizo la imagen, si no es tuya ni del juego. Opcional.',
  },
  /** «Cuentas de la web» (ENT-2): todas las cuentas de miembros y su Premium. Solo para administradores. */
  members: {
    title: 'Cuentas de la web',
    intro:
      'Todas las cuentas creadas en la web, con su Premium y hasta cuándo les dura. Abre una para ' +
      'darle o quitarle Premium, o para bloquearla.',
    noAccess: 'Esta página es solo para administradores.',
    searchLabel: 'Correo o nombre',
    searchButton: 'Buscar',
    sortLabel: 'Ordenar por',
    sorts: {
      newest: 'Las más nuevas',
      oldest: 'Las más antiguas',
      lastSeen: 'Última visita',
      premiumEnd: 'Premium que acaba antes',
    },
    filtersLabel: 'Qué cuentas ver',
    filters: {
      all: 'Todas',
      premium: 'Con Premium',
      free: 'Sin Premium',
      blocked: 'Bloqueadas',
    },
    listLabel: 'Cuentas',
    empty: 'No hay ninguna cuenta con eso.',
    matches: (count: number) => (count === 1 ? '1 cuenta' : `${count} cuentas`),
    pagesLabel: 'Páginas de cuentas',
    page: (page: number, pages: number) => `Página ${page} de ${pages}`,
    previous: 'Anterior',
    next: 'Siguiente',
    premium: 'Premium',
    free: 'Sin Premium',
    lapsed: 'Premium terminado',
    blocked: 'Bloqueada',
    facts: {
      createdAt: 'Cuenta creada',
      lastSeenAt: 'Última visita',
      providers: 'Entra con',
      characters: 'Personajes',
    },
    neverSeen: 'Sin registro',
    providers: { google: 'Google', discord: 'Discord', credential: 'Correo y clave' } as Record<
      string,
      string
    >,
    noProviders: 'Enlace por correo',
    entitlementsTitle: 'Su Premium',
    noEntitlements: 'Todavía no ha tenido Premium.',
    sources: { manual: 'Manual', polar: 'Polar', paddle: 'Paddle', kofi: 'Ko-fi' },
    /** El nombre de un plan; uno sin nombre sale tal cual. */
    plans: {
      beta: 'dado desde el panel',
      'navidad-2026': 'regalo de Navidad',
      apoyo: 'por su apoyo',
    } as Record<string, string>,
    statuses: {
      active: 'Vigente',
      /** Una fila vigente cuyo fin ya pasó. */
      ended: 'Terminado',
      canceled: 'Cancelado',
      past_due: 'Pago pendiente',
      revoked: 'Revocado',
    },
    until: (date: string) => `hasta el ${date}`,
    /** Un Premium quitado: su fecha ya no es hasta cuándo dura, sino hasta cuándo iba a durar. */
    wasUntil: (date: string) => `iba hasta el ${date}`,
    endedOn: (date: string) => `acabó el ${date}`,
    noEnd: 'sin fecha de fin',
    untilLabel: 'Premium hasta',
    untilHelp: 'Hasta el final de ese día, hora de Colombia. Si ya tiene, vale la fecha más larga.',
    grant: 'Dar Premium',
    revoke: 'Quitar',
    block: 'Bloquear cuenta',
    blockHelp: 'No podrá entrar y se cierran sus sesiones. No se borra nada.',
    unblock: 'Desbloquear cuenta',
    waiting: {
      title: 'Apoyos sin cuenta',
      intro:
        'Pagos de Ko-fi que dan Premium y no sabemos de quién son, o en otra moneda: comprueba ' +
        'cuántos euros son y elige el tiempo. Escribe el correo de su cuenta para dárselo. Si ' +
        'nadie los pide, se borran solos.',
      noName: 'Sin nombre',
      paidOn: (date: string) => `del ${date}`,
      ref: (ref: string) => `Pago ${ref}`,
      emailLabel: 'Correo de su cuenta',
      assign: (days: number) => `Dar ${days} días`,
      assignChosen: 'Dar ese tiempo',
      daysLabel: 'Tiempo que da',
      daysOption: (cents: number, days: number) => `${days} días (desde ${cents / 100} €)`,
    },
    notices: {
      granted: 'Listo: ya tiene Premium.',
      revoked: 'Listo: ya no tiene ese Premium.',
      blocked: 'Listo: la cuenta está bloqueada y sus sesiones se cerraron.',
      unblocked: 'Listo: la cuenta puede volver a entrar.',
      forbidden: 'Solo un administrador puede gestionar cuentas.',
      invalid: 'Elige un día que todavía no haya pasado y que no pase de 10 años.',
      not_found: 'No encontré eso. Busca de nuevo.',
      not_manual: 'Ese Premium viene de un pago: se cambia desde el proveedor, no aquí.',
    },
  },
  /** «Cuentas por dispositivo»: los navegadores con varias cuentas, en /admin/dispositivos. */
  devices: {
    title: 'Cuentas por dispositivo',
    intro:
      'Los navegadores desde los que se registraron o entraron varias cuentas, primero los que ' +
      'tienen más. Una familia que comparte ordenador también sale aquí: mira las fechas antes ' +
      'de bloquear. Borrar las cookies se salta este registro, así que no es una prueba.',
    noAccess: 'Esta página es solo para administradores.',
    empty: 'Ningún navegador tiene más de una cuenta.',
    device: (label: string) => `Navegador ${label}`,
    lastSeen: (date: string) => `Visto por última vez el ${date}`,
    memberSince: (date: string) => `cuenta del ${date}`,
    signedUpHere: 'se registró aquí',
    onlySignedIn: 'solo entró aquí',
    /** La última vez que se usó la cuenta, aquí o en otro navegador. */
    lastVisit: (date: string) => `última visita el ${date}`,
    blocked: 'Bloqueada',
    block: 'Bloquear cuenta',
    unblock: 'Desbloquear',
    notices: {
      blocked: 'Listo: la cuenta está bloqueada y sus sesiones se cerraron.',
      unblocked: 'Listo: la cuenta puede volver a entrar.',
      forbidden: 'Solo un administrador puede bloquear cuentas.',
      not_found: 'Esa cuenta ya no existe.',
    },
  },
  /** «Comentarios» (CMT-4, S20.2): la cola de moderación, en /admin/comentarios. */
  comments: {
    title: 'Comentarios',
    intro:
      'Lo que los lectores reportaron en las guías, lo que está oculto y todo lo demás. ' +
      'Decide qué se queda.',
    noAccess: 'Esta página es solo para quien modera comentarios.',
    tabsLabel: 'Qué comentarios ver',
    tabs: { reported: 'Reportados', hidden: 'Ocultos', all: 'Todos' },
    empty: 'Nada pendiente. Buen trabajo.',
    listLabel: 'Comentarios',
    blocked: 'Bloqueado',
    in: 'en',
    older: 'Ver los anteriores',
    newer: 'Ver los más nuevos',
    reportOne: '1 reporte',
    reports: (count: number) => `${count} reportes`,
    reasons: {
      spam: 'Spam o publicidad',
      offensive: 'Insulta o acosa',
      other: 'Otra cosa',
      // Solo se elige en un intercambio de almas (C2).
      cheat: 'Engaña en los cambios',
    },
    autoHidden: 'oculto solo',
    hidden: 'Oculto',
    hiddenByBlock: 'Oculto por bloqueo',
    actions: {
      hide: 'Ocultar',
      show: 'Volver a mostrar',
      keep: 'Está bien, dejarlo',
      delete: 'Borrar',
      block: (name: string) => `Bloquear a ${name}`,
      unblock: (name: string) => `Desbloquear a ${name}`,
    },
    confirmDelete: '¿Borrar este comentario? No se puede deshacer.',
    cancel: 'Cancelar',
    confirmBlock: (name: string) =>
      `¿Bloquear a ${name}? No podrá comentar más y sus comentarios se ocultan.`,
    confirmUnblock: (name: string) =>
      `¿Desbloquear a ${name}? Podrá comentar otra vez y vuelven a verse los comentarios que ` +
      'ocultó el bloqueo.',
    done: {
      hide: 'Oculto. Ya no lo ve nadie.',
      show: 'Visible otra vez.',
      keep: 'Reportes descartados.',
      delete: 'Borrado.',
      block: (name: string) => `${name} ya no puede comentar.`,
      unblock: (name: string) => `${name} puede volver a comentar.`,
    },
    errors: {
      forbidden: 'No tienes permiso para moderar comentarios.',
      invalid: 'No entendí esa acción. Recarga la página.',
      not_found: 'Ese comentario ya no existe o cambió. Recarga la página.',
      blocked: 'Quien lo escribió está bloqueado. Desbloquéalo primero.',
      unexpected: 'No se pudo. Prueba otra vez en un momento.',
    },
  },
  /**
   * El tablero de anuncios (C1) en la misma cola. Solo se usa con el tablero encendido; lo que no
   * está aquí es igual que en los comentarios.
   */
  boardQueue: {
    sectionsLabel: 'De dónde',
    sections: { comments: 'Comentarios de guías', board: 'Tablero', trades: 'Intercambios' },
    intro:
      'Los anuncios y los mensajes del tablero que alguien reportó, y los que están ocultos. De ' +
      'un mensaje ves los de justo antes y después, no la conversación entera.',
    tabsLabel: 'Qué ver del tablero',
    listLabel: 'Anuncios y mensajes',
    post: 'Anuncio para',
    message: 'Mensaje en un anuncio para',
    /** Por qué lo reportado ya no lo ve nadie. */
    gone: { deleted: 'Su autor borró el anuncio', expired: 'La conversación terminó' },
    around: 'Lo de alrededor',
    aroundHint: 'Este es el mensaje reportado',
    confirmDelete: {
      post: '¿Borrar este anuncio y toda su conversación? No se puede deshacer.',
      message: '¿Borrar este mensaje? No se puede deshacer.',
    },
    confirmBlock: (name: string) =>
      `¿Bloquear a ${name}? No podrá comentar ni escribir en el tablero, y lo suyo deja de verse.`,
    confirmUnblock: (name: string) =>
      `¿Desbloquear a ${name}? Podrá comentar y escribir en el tablero otra vez, y vuelve a verse ` +
      'lo que ocultó el bloqueo.',
    done: {
      block: (name: string) => `${name} ya no puede comentar ni escribir en el tablero.`,
      unblock: (name: string) => `${name} puede volver a comentar y a escribir en el tablero.`,
    },
    notFound: 'Eso ya no existe o cambió. Recarga la página.',
  },
  /** El intercambio de almas (C2) en la misma cola. Solo se usa con él encendido. */
  tradeQueue: {
    intro:
      'Las personas y los mensajes que alguien reportó en un intercambio de almas, y los mensajes ' +
      'ocultos. Ves unos pocos mensajes, no la conversación entera.',
    tabsLabel: 'Qué ver de los intercambios',
    listLabel: 'Personas y mensajes',
    person: 'Persona reportada en un intercambio con',
    message: 'Mensaje en un intercambio con',
    gone: 'La conversación terminó',
    latest: 'Lo último que se escribieron',
    nothing: 'No se escribieron nada.',
    confirmBlock: (name: string, board: boolean) =>
      `¿Bloquear a ${name}? No podrá comentar${board ? ', escribir en el tablero' : ''} ni ` +
      'intercambiar almas. Lo suyo deja de verse y sus intercambios abiertos se cancelan.',
    confirmUnblock: (name: string, board: boolean) =>
      `¿Desbloquear a ${name}? Podrá comentar${board ? ', escribir en el tablero' : ''} e ` +
      'intercambiar almas otra vez, y vuelve a verse lo que ocultó el bloqueo. Los intercambios ' +
      'cancelados no vuelven.',
    done: {
      block: (name: string, board: boolean) =>
        `${name} ya no puede comentar${board ? ', escribir en el tablero' : ''} ni intercambiar almas.`,
      unblock: (name: string, board: boolean) =>
        `${name} puede volver a comentar${board ? ', a escribir en el tablero' : ''} y a intercambiar almas.`,
    },
  },
  betaTesters: {
    singular: 'Tester de la beta',
    plural: 'Testers de la beta',
    email: 'Correo',
    emailDescription:
      'El correo con el que entrará en la web: el de su cuenta de Google o Discord, o el que ' +
      'use para registrarse. Al guardar, puede entrar en menos de un minuto.',
    note: 'Quién es',
    noteDescription: 'Para reconocerlo en la lista. Solo lo ve el panel.',
  },
  users: {
    name: 'Nombre',
    nameDescription: 'Cómo te llamamos en el panel.',
    role: 'Permisos',
    roles: { admin: 'Administrador', editor: 'Editor' },
    roleDescription:
      'Un editor crea, edita y publica, y borra las guías que hizo a mano. Un administrador, ' +
      'además, borra lo importado y las imágenes, cambia el orden y los enlaces con los datos del juego, ' +
      'y gestiona las cuentas.',
    moderateComments: 'Moderar comentarios',
    moderateCommentsDescription:
      'Deja que esta cuenta modere los comentarios de las guías: ocultar, borrar y bloquear. ' +
      'Nada más. Un administrador ya puede, sin marcarlo. Solo un administrador lo cambia.',
    // Con el tablero de anuncios encendido (`boardEnabled`), el mismo permiso también lo modera.
    moderateBoardDescription:
      'Deja que esta cuenta modere los comentarios de las guías y los anuncios del tablero: ' +
      'ocultar, borrar y bloquear. Nada más. Un administrador ya puede, sin marcarlo. Solo un ' +
      'administrador lo cambia.',
    // Con el intercambio de almas encendido (`tradesEnabled`), también lo que se reporta en él.
    moderateTradesDescription:
      'Deja que esta cuenta modere lo que los miembros escriben y reportan: ocultar, borrar y ' +
      'bloquear. Nada más. Un administrador ya puede, sin marcarlo. Solo un administrador lo ' +
      'cambia.',
    lastAdmin: 'Tiene que quedar al menos un administrador: dale ese permiso a otra cuenta antes.',
  },
  /** Por qué un campo no se deja cambiar (docs/research/backlog.md, A-23). */
  locks: {
    order:
      'Cuando ya tiene un número, solo un administrador puede cambiarlo: mueve la página en ' +
      'las listas y el menú de la web.',
    dofusDb:
      'Cuando ya tiene uno, solo un administrador puede cambiarlo: de él salen los datos que ' +
      'se rellenan solos, y cambiarlo los mezclaría con los de otro.',
  },
  /** Una imagen que trajo DofusDB para sus datos: no se borra desde el panel (A-17). */
  gameAssetDelete:
    'Esta imagen es arte del juego: llega sola y la usan sus datos (misiones, objetos, ' +
    'monstruos, PNJ y logros). No se borra desde el panel.',
  /** Lo que se dice al negarse a borrar algo que sale en otras guías (A-17). */
  references: {
    media: { subject: 'Esta imagen', feminine: true },
    'achievement-pages': { subject: 'Esta página de logro', feminine: true },
    'achievement-groups': { subject: 'Este metalogro', feminine: false },
    'quest-guides': { subject: 'Esta guía de misión', feminine: true },
    'dofus-guides': { subject: 'Esta guía de Dofus', feminine: true },
    // Lo que apunta a una página son las que van dentro de ella, no guías donde sale.
    pages: { subject: 'Esta página', feminine: true },
  },
  /** «Corrección de Torre» en los datos de DofusDB (src/collections/torre-correction.ts). */
  /** «Refrescos de datos»: traer los datos del juego (refresh-runs.ts). */
  gameDataRefresh: {
    singular: 'Refresco de datos',
    plural: 'Refrescos de datos',
    startedAt: 'Empezó',
    finishedAt: 'Acabó',
    trigger: 'Lo lanzó',
    triggers: {
      schedule: 'La tarea semanal',
      panel: 'El botón del panel',
      script: 'Un script a mano',
    },
    status: 'Resultado',
    statuses: {
      running: 'En marcha',
      ok: 'Hecho',
      partial: 'Con filas fallidas',
      failed: 'Falló',
    },
    requestedBy: 'Cuenta',
    report: 'Resumen',
    reportHelp: 'Lo creado, actualizado, sin cambios y fallido en cada colección.',
    error: 'Error',
    stale:
      'Se cortó antes de acabar (el proceso se paró). El siguiente refresco sigue donde se quedó.',
    // El recuadro de arriba de la lista (src/components/admin/GameDataRefresh.tsx).
    title: 'Traer los datos del juego',
    help:
      'Los datos del juego se ponen al día solos una vez por semana. Si Ankama sacó algo ' +
      'nuevo y no quieres esperar, tráelos ahora: tarda unos minutos y tu «Corrección de ' +
      'Torre» y tus guías no se tocan. Lo nuevo sale en la web un minuto después de acabar.',
    button: 'Traer ahora',
    starting: 'Empezando…',
    started: 'Empezó. Tarda unos minutos: recarga la página para ver cómo va.',
    busy: 'Ya hay uno en marcha. Espera a que acabe.',
    failedToStart: 'No se pudo empezar. Prueba otra vez en un rato.',
    adminOnly: 'Solo una cuenta de administrador puede traerlos a mano.',
    never: 'Todavía no se ha traído nada desde el panel ni la tarea semanal.',
    last: 'Último:',
  },
  correction: {
    label: 'Corrección de Torre',
    help:
      'Si el dato del juego está mal, corrígelo aquí: lo que escribas gana en todas las páginas ' +
      'donde sale este dato. Lo que dejes vacío sigue siendo del juego, y el refresco de ' +
      'los datos del juego nunca lo toca.',
    name: 'Nombre',
    nameHelp: 'Cómo se llama en la web. Vacío: el del juego.',
    level: 'Nivel',
    levelHelp: 'El nivel que enseña la web. Vacío: el del juego.',
    image: 'Imagen',
    imageHelp: 'Sustituye la imagen del juego en la web. Vacía: la del juego.',
    hidden: 'Ocultar en la web',
    hiddenHelp:
      'No sale en ninguna página: ni en los combates, ni en «Necesitarás», ni en las ' +
      'checklists o las almas.',
    flag: 'Corregido por Torre',
    flagHelp: 'Se marca solo cuando hay algo en «Corrección de Torre». Fíltralo en la lista.',
  },
  /** El fondo de zona de una subzona (src/components/admin/ZoneBackgroundButton.tsx). */
  zoneBackground: {
    background: 'Fondo de la zona',
    backgroundHelp:
      'Sale detrás de las guías de misión y las páginas de logro de esta zona, bajo un velo ' +
      'del color de la página. Puedes subir tu propia imagen o traerla del juego.',
    mapId: 'Mapa del fondo',
    mapIdHelp:
      'El número del mapa del juego cuyo dibujo es el fondo. Escribe otro y pulsa el botón ' +
      'para cambiarlo; vacío, se elige uno solo.',
    button: 'Traer fondo del juego',
    working: 'Trayendo el fondo…',
    done: 'Listo: el fondo ya sale en las guías y los logros de esta zona.',
    error: 'No se pudo traer el fondo del juego. Prueba otra vez o con otro mapa.',
    noMaps: 'El juego no tiene ningún mapa de esta zona. Escribe uno en «Mapa del fondo».',
    forbidden: 'Solo una cuenta de administrador puede traer el fondo.',
    signIn: 'Inicia sesión en el panel.',
    invalid: 'Subzona o mapa no válidos.',
    pageOverride: 'Fondo de la página',
    pageOverrideHelp:
      'Opcional. Sale detrás de toda la página en lugar del fondo de su zona. Vacío, la ' +
      'página usa el de la zona de su misión, si lo tiene.',
  },
  /** El botón que copia DofusDB en lo vacío, bajo el enlace de una guía o un logro. */
  dofusDbFill: {
    button: 'Rellenar con datos del juego',
    working: 'Rellenando…',
    filled: 'Listo: se copió lo que estaba vacío. Guarda para conservarlo.',
    nothing: 'No hay nada vacío que el juego pueda rellenar.',
    error: 'No se pudieron cargar los datos del juego. Prueba otra vez.',
  },
  /** La tarjeta de arriba de un formulario (DocContext). */
  context: {
    label: (kind: string) => `${kind}: dónde se ve`,
    shows: 'Se ve en:',
  },
  /** Las opciones explicadas (OptionCards): el nombre viejo, mientras Torre aprende el nuevo. */
  options: {
    was: (name: string) => `Antes: «${name}»`,
  },
  technical: {
    label: 'Datos técnicos',
    copy: 'Copiar',
    copied: 'Copiado',
    copyFailed: 'No se pudo copiar. Selecciónalo y cópialo a mano.',
    copyLabel: (what: string) => `Copiar ${what}`,
  },
  /**
   * Palabras de Payload que cambiamos (i18n.translations.es). El estado de la cabecera dice
   * si lo guardado ya está en la web; «Visible en la web» es otra cosa, de Torre.
   */
  translations: {
    version: {
      status: 'Estado',
      draft: 'Borrador, sin publicar',
      published: 'Publicado en la web',
      changed: 'Con cambios sin publicar',
      draftHasPublishedVersion: 'Con cambios sin publicar',
      previouslyDraft: 'Era un borrador',
      previouslyPublished: 'Estaba publicado',
      aboutToUnpublish:
        'Vas a quitar esta página de la web. Seguirá aquí como borrador. ¿Seguimos?',
      aboutToRevertToPublished:
        'Vas a descartar los cambios sin publicar y volver a lo que está en la web. ¿Seguimos?',
      aboutToPublishSelection: 'Vas a publicar en la web todo lo que elegiste. ¿Seguimos?',
      aboutToUnpublishSelection:
        'Vas a quitar de la web todo lo que elegiste. Seguirá aquí como borrador. ¿Seguimos?',
      aboutToRestore: 'Vas a dejar este documento como estaba el {{versionDate}}. ¿Seguimos?',
    },
    fields: {
      collapseAll: 'Cerrar todo',
      showAll: 'Abrir todo',
    },
  },
  rowLabels: {
    step: 'Paso',
    segment: 'Tramo',
    quest: 'Misión',
    need: 'Objeto',
    group: 'Grupo',
    row: 'Fila',
    note: 'Aviso',
    achievement: 'Logro',
    dungeon: 'Mazmorra',
    prerequisite: 'Prerrequisito',
    soul: 'Alma',
    /** Tras el nombre de la primera de varias misiones alternativas. */
    alternatives: (more: number) => ` (o ${more} más)`,
  },
} as const

/**
 * Una fila numerada: «Paso 3», y con su texto «Paso 3: Habla con Ganymede». `qualifier` va
 * tras el número («Tramo 2 (Detente aquí)») y `suffix` tras el texto ya cortado, así que
 * nunca se pierde («… (o 17 más)»).
 */
export function rowLabelText(
  singular: string,
  rowIndex: number | undefined,
  text?: string,
  { qualifier, suffix = '' }: { qualifier?: string; suffix?: string } = {},
) {
  const number = (rowIndex ?? 0) + 1
  const head = qualifier ? `${singular} ${number} (${qualifier})` : `${singular} ${number}`
  const clean = text?.replace(/\s+/g, ' ').trim()
  return clean ? `${head}: ${truncateLabel(clean)}${suffix}` : head
}

/** Corta un texto largo en una palabra y añade «…»: la fila cabe en una línea. */
export function truncateLabel(text: string, max = 60): string {
  if (text.length <= max) return text
  const cut = text.slice(0, max - 1)
  const space = cut.lastIndexOf(' ')
  return `${(space > max / 2 ? cut.slice(0, space) : cut).trimEnd()}…`
}

/** Dónde se abre lo que tiene dirección: una página propia, o el panel de un metalogro. */
export type AddressKind = 'page' | 'metalogro'

/**
 * La dirección completa: torrentearcano.com/aprendizaje-escudero. Un metalogro no tiene
 * página: se abre en su panel del índice, /metalogros#astrub (como metalogroHref).
 */
export function pageAddress(
  slug: string | null | undefined,
  kind: AddressKind = 'page',
): string | null {
  const clean = slug?.trim()
  if (!clean) return null
  const path = kind === 'metalogro' ? `metalogros#${clean.replace(/^metalogro-/, '')}` : clean
  return `${SITE_HOST}/${path}`
}

/**
 * Cuándo cambió algo, sin depender de la zona horaria del servidor: «hace 5 minutos»,
 * «hace 3 horas», «hace 2 días»; más de un mes, la fecha en la hora de Torre.
 */
export function relativeTime(iso: string, now: Date = new Date()): string {
  const then = new Date(iso)
  const minutes = Math.floor((now.getTime() - then.getTime()) / 60_000)
  if (!Number.isFinite(minutes)) return ''
  if (minutes < 1) return 'ahora mismo'
  if (minutes < 60) return minutes === 1 ? 'hace 1 minuto' : `hace ${minutes} minutos`
  const hours = Math.floor(minutes / 60)
  if (hours < 24) return hours === 1 ? 'hace 1 hora' : `hace ${hours} horas`
  const days = Math.floor(hours / 24)
  if (days < 31) return days === 1 ? 'hace 1 día' : `hace ${days} días`
  return then.toLocaleDateString('es', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: TORRE_TIME_ZONE,
  })
}

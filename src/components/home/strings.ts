// Los textos de la portada (AGENTS.md, Language). Los de su búsqueda van en
// hero-search-strings.ts, que es lo que viaja con su isla.
import type { ReactNode } from 'react'

// Los títulos, entradillas y frases que son de Torre (las de cada sección, los puntos de la
// guía de muestra, el bloque de Torre) están en «Portada e índices»
// (src/lib/site-copy/defaults.ts); aquí, lo que no es contenido y el dibujo de la guía.
export const homeStrings = {
  who: 'Torre',
  searchForm: 'Buscar una misión',
  searchHelp:
    'Escribe al menos 2 letras; las flechas recorren las misiones e Intro abre la elegida.',
  notice: {
    label: 'Aviso de Torre',
    close: 'Cerrar el aviso',
  },
  live: {
    label: 'Torre en directo',
    title: 'Torre está en directo',
    go: 'Ver',
    goMore: ' directo',
  },
  areas: {
    quests: 'Misiones y logros',
    /** Las cifras de las guías y los logros, y detrás la frase de Torre. */
    questsText: (
      guides: ReactNode,
      achievements: ReactNode,
      counts: { guides: number; achievements: number },
      text: string,
    ) => [
      guides,
      counts.guides === 1 ? ' misión en ' : ' misiones en ',
      achievements,
      counts.achievements === 1 ? ' logro.' : ' logros.',
      ` ${text}`,
    ],
    dofus: 'Guías de Dofus',
    checklists: 'Checklists',
    /** Tres pasos reales del checklist del Silvestre, para la tarjeta. */
    checklistsRows: [
      { n: 46, zone: 'Isla de Pandala:', quest: 'En nombre del arte', done: true },
      { n: 47, zone: 'Alineamiento Bontariano:', quest: 'misión 55', done: true },
      { n: 48, zone: 'Isla de Pandala:', quest: 'El festival del farol', done: false },
    ],
    planner: 'Planificador',
    plannerText: 'Elige varios Dofus y sale una sola ruta, con lo que se repite hecho una vez.',
    /** Las paradas de la ruta dibujada en la tarjeta. */
    plannerRoute: ['Isla de Pandala', 'Mazmorras juntas', 'Isla de Frigost'],
    games: 'Juegos',
    gamesText: 'Adivina el mapa y adivina el monstruo, con un reto nuevo cada día.',
    community: 'Comunidad',
    communityText: 'Encuentra grupo, cambia almas y habla con los demás.',
    classes: 'Clases',
    dungeons: 'Mazmorras',
  },
  lineup: {
    road: 'En qué paso consigues cada Dofus',
    stop: (name: string) => `${name}, paso`,
    steps: 'Así empieza',
    souls: 'Las primeras almas',
    open: 'Abrir la checklist',
    all: 'Ver todas las checklists',
    /** Cada checklist del reparto (lineup/cast.ts): qué es y por qué la presenta ese personaje. */
    cast: {
      'checklist-progresion': {
        name: 'Progresión',
        text: 'Del nivel 1 al 200 con todos los Dofus, paso a paso.',
        who: 'Ganymed te da la primera misión en Incarnam.',
      },
      'checklist-silvestre': {
        name: 'Dofus Silvestre',
        text: 'Todo el Mundo de los Doce con la guía de Sandglass.',
        who: 'La ruta termina con Silvosse.',
      },
      'checklist-todos-dofus': {
        name: 'Rush de todos los Dofus',
        text: 'Del Dofawa al Vulbis en una sola ruta.',
        who: 'Fallanster te manda a buscar los Dofus.',
      },
      'checklist-dofus-de-los-hielos': {
        name: 'Dofus de los Hielos',
        text: 'Los misterios de la isla de Frigost.',
        who: 'Al final te espera el Conde Kontatrás.',
      },
      'lista-ocre': {
        name: 'Dofus Ocre',
        text: 'Las almas de la eterna cosecha, una a una.',
        who: 'Otomai te pide las almas.',
      },
      'checklist-nebuloso': {
        name: 'Dofus Nebuloso',
        text: 'Con el Dofus de los Vigilantes por el camino.',
        who: 'En el Xelorium hablas con el dios Xelor.',
      },
    },
  },
  tools: {
    title: 'Herramientas para jugar',
    pause: 'Pausar',
    resume: 'Reproducir',
    again: 'Repetir la animación',
    tag: { premium: 'Premium', free: 'Gratis', account: 'Cuenta gratis' },
    /** Cada pestaña: su nombre, qué hace y adónde lleva; `member`, el enlace de quien tiene Premium. */
    items: {
      planner: {
        name: 'Planificador',
        text: 'Elige varios Dofus y sale una sola ruta. La mazmorra que piden dos misiones se hace una vez.',
        go: 'Abrir el planificador',
        member: null,
      },
      games: {
        name: 'Juegos',
        text: 'Adivina el monstruo antes de que se vea del todo, o en qué mapa estás. Cada día hay un reto nuevo.',
        go: 'Jugar',
        member: null,
      },
      board: {
        name: 'Tablero',
        text: 'Encuentra gente para una mazmorra o una misión, aunque no jueguen a la misma hora. Responder es gratis y publicar es de Premium.',
        go: 'Ver el tablero',
        member: null,
      },
      overlay: {
        name: 'Encima del juego',
        text: 'La guía en una ventana pequeña que se queda sobre Dofus. Avanza paso a paso y copia las coordenadas sin salir del juego.',
        go: 'Ver Premium',
        member: 'Elegir una guía',
      },
      trades: {
        name: 'Intercambio de almas',
        text: 'Cambia las almas que tienes repetidas por las que te faltan para el Dofus Ocre. Proponer cambios es gratis.',
        go: 'Ver los intercambios',
        member: null,
      },
      import: {
        name: 'Importar desde Dofus',
        text: 'Sube capturas de tus misiones terminadas y se marcan en tu personaje. Las imágenes no salen de tu navegador.',
        go: 'Ver Premium',
        member: 'Importar mis misiones',
      },
    },
    you: 'Tú',
  },
  /** Las escenas de las herramientas: ejemplos con datos del juego y de la web. */
  scenes: {
    planner: {
      title: 'Hielos y Ébano',
      text: 'Una sola ruta para los dos',
      quests: ['Las joyas de la corona', 'Los cazadores'],
      end: 'Una mazmorra, dos misiones',
      boss: 'Morsagüino Real',
    },
    games: { question: '¿Qué monstruo es?', answer: 'Crunchidor', right: '¡Es el Crunchidor!' },
    board: {
      boss: 'Rey Nidas',
      by: 'Lo busca Torrente-Arcano',
      missing: ['Faltan 2', 'Falta 1', 'Grupo completo'],
      crew: ['Torrente-Arcano', 'Sram', 'Tú', 'Hipermago'],
      join: '¡Me apunto!',
      when: '¿Mañana a las nueve?',
      too: '¡Y yo!',
    },
    overlay: {
      address: 'torrentearcano.com',
      guide: 'El receptáculo de los Dofus',
      where: (total: number) => ['Paso ', ` de ${total}`],
      back: 'Anterior',
      next: 'Siguiente',
      finish: 'Marcar como hecha',
      undo: 'Hecha · deshacer',
      done: 'Misión hecha',
      undone: 'Misión sin hacer',
      copied: 'Copiado:',
      copy: (coordinates: string) => `Copiar el viaje a ${coordinates}`,
    },
    trades: {
      steps: ['Propones', 'Acepta', 'Cambian en el juego'],
      offer: '¿Tsumani por Gurlo?',
      yes: '¡Hecho!',
      other: 'Torrente-Arcano',
      mine: ['Tsumani el Inundador', 'Ya es tuya'],
      theirs: ['Gurlo el Terrible', 'Ya es suya'],
    },
    import: {
      window: 'Misiones',
      tabs: ['En proceso', 'Terminadas'],
      closed: ['Eventos', 'Justicieros'],
      group: 'Krosmoz',
      quests: [
        ['El fin del reinado', 'Niv. 6'],
        ['Reír a base de palos', 'Niv. 10-200'],
        ['Paseo por Zurcalia', 'Niv. 10-200'],
        ['Limpieza general', 'Niv. 15'],
        ['Barnabé en el espacio', 'Niv. 15-200'],
        ['¡Bien velludo Kerubim!', 'Niv. 15-200'],
        ['¡Que brille, que brille!', 'Niv. 15-200'],
        ['En busca del tiempo perdido', 'Niv. 30'],
      ],
      read: '13 misiones',
      more: 'y 10 más',
    },
  },
  perks: {
    title: 'Juega con Premium',
    lead: 'Más personajes, la web sin anuncios y herramientas para avanzar más rápido. Y una forma de apoyar el trabajo de Torre.',
    see: 'Ver Premium',
    signUp: 'Crear cuenta gratis',
    free: 'Las guías y las checklists siguen siendo gratis.',
    /** Lo mismo para quien ya lo tiene. */
    mine: {
      title: 'Tu Premium',
      lead: 'Todo esto ya lo tienes en tu cuenta.',
      go: 'Abrir el planificador',
    },
    compare: {
      label: 'Comparar la web gratis y con Premium',
      free: 'Gratis',
      premium: 'Premium',
      ad: 'Anuncio',
      resume: ['Ibas por el paso 5', 'Seguir'],
      guide: 'El receptáculo de los Dofus',
      step: ['Habla con ', 'Chonayu', ' en la taberna del Fermenté.'],
      window: ['Encima del juego', 'Paso 5 de 21', 'Pídele una pinta del visionario.'],
      character: 'Tu personaje',
      team: 'Mi equipo',
      /** El reparto es un ejemplo. */
      alone: [{ face: 'hipermago-hombre', name: 'Hipermago', state: 'Uno solo', done: false }],
      crew: [
        { face: 'hipermago-hombre', name: 'Hipermago', state: 'Paso 5', done: false },
        { face: 'xelor-mujer', name: 'Xelor', state: 'Hecha', done: true },
        { face: 'ocra-mujer', name: 'Ocra', state: 'Le falta', done: false },
        { face: 'yopuka-hombre', name: 'Yopuka', state: 'Hecha', done: true },
      ],
      shopping: 'Lista de compras',
      buy: ['Zanahowia', '2'],
    },
    list: [
      ['Sin anuncios', 'En ninguna página, en todos tus dispositivos.'],
      [
        'Todos tus personajes',
        'Cada uno con su progreso, y Mi equipo te dice qué le falta a cada cual.',
      ],
      [
        'Guía encima del juego',
        'Los pasos y las coordenadas en una ventana que flota sobre Dofus.',
      ],
      ['Planificador de Dofus', 'Solo lo que te falta, en orden y agrupado por zona.'],
      ['Importar desde Dofus', 'Sube capturas de tus misiones terminadas y quedan marcadas.'],
      ['Seguir donde ibas', 'Vuelves a la guía o checklist que dejaste, en el paso exacto.'],
    ],
    themes: {
      title: 'Temas de Premium.',
      try: 'Pruébalos en esta página.',
      pick: 'Elige el tuyo.',
      label: 'Probar un tema',
      yours: 'El tuyo',
    },
  },
  tour: {
    caption: 'Así se ve la guía de la misión Seis pies bajo tierra',
    guide: 'Seis pies bajo tierra',
    meta: ['Misión de Astrub - Nivel 20 - Empieza con ', 'Hupe Esse'],
    prerequisites: 'Prerrequisitos',
    prerequisite: 'Esto hace aguas',
    needs: 'Necesitarás',
    fight: 'Combate (solo)',
    rewards: 'Recompensas',
    xp: [' a ', ' XP'],
    kamas: ' kamas',
    items: ' objetos',
    step: ['Habla con ', 'Hupe Esse', ' para empezar la misión.'],
    shot: 'Captura del paso 1: el personaje recibe un paquete en una biblioteca de madera.',
    tipsTitle: 'Recomendaciones de Torre',
    tips: [
      'Intenta vencer primero al ',
      'Ramán',
      '. En mi opinión, es el más molesto, ya que pega de lejos y te puede quitar PA y stats.',
    ],
  },
  author: {
    portrait: 'El avatar de Torre: un chico con sombrero cónico y una sonrisa de oreja a oreja.',
    liveTitle: 'En directo ahora en Twitch',
    liveGo: 'Ver directo',
    channels: { twitch: ' · directos', kick: ' · directos', youtube: ' · vídeos' },
  },
}

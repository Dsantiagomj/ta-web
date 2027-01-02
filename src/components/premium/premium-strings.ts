// Los textos de /premium, copiados del prototipo premium-bloqueos. Ni una palabra sobre cómo se
// concedió Premium: la página es la misma para todos. Con las donaciones de Ko-fi encendidas
// dice cómo se consigue; apagadas, «Muy pronto».
type CompareRow = {
  name: string
  hint?: string
  free: string
  premium?: string
  /** Dice qué se puede hacer, con palabras: en el móvil va más pequeño para caber en su columna. */
  words?: true
}

/** Lo que abre Premium que también se enseña en «Suscripción», con las mismas palabras. */
export const premiumFeatures = {
  import: {
    name: 'Importar desde Dofus',
    hint: 'Sube capturas de tus misiones terminadas y las marcamos en tu personaje.',
  },
  planner: {
    name: 'Planificador de Dofus',
    hint: 'Elige un Dofus y ve solo lo que le falta a tu personaje, en orden y agrupado por zona.',
  },
  offline: {
    name: 'Guías sin conexión',
    hint: 'Las guías que guardes se leen sin internet, en el celular o en una segunda pantalla.',
  },
  overlay: {
    name: 'Guía encima del juego',
    hint: 'Los pasos, lo que necesitas y las coordenadas en una ventana que flota sobre Dofus. También tu lista de ofrendas del Almanax.',
  },
} as const

export const premiumStrings = {
  // Lo que enseñan los buscadores y la vista previa al compartir.
  seo: {
    title: 'Premium de Torrente Arcano',
    description:
      'Qué incluye Premium: más personajes, todos tus dispositivos, la web sin anuncios y herramientas para avanzar más rápido. Las guías siguen siendo gratis.',
  },
  eyebrow: 'Torrente Arcano',
  title: 'Premium',
  lead: 'Más personajes, todos tus dispositivos, la web sin anuncios y herramientas para avanzar más rápido. Y una forma de apoyar el trabajo de Torre. Las guías y tus checklists siguen siendo gratis.',
  soon: {
    title: 'Muy pronto',
    tag: 'Próximamente',
    text: 'Premium está por llegar. El día que abra lo anunciamos en Discord y podrás activarlo desde esta página.',
    cta: 'Unirme al Discord',
  },
  // Con las donaciones encendidas, en lugar de «Muy pronto».
  how: {
    title: 'Cómo tener Premium',
    text: 'Una donación a Torre en Ko-fi te da Premium: 30 días desde 4 euros, 3 meses desde 10, 6 meses desde 19 y 12 meses desde 36.',
    cta: 'Conseguir Premium',
  },
  // Mientras dura el regalo de Navidad; su línea, con la fecha, es de src/lib/members/gift.ts.
  gift: {
    new: 'Crea tu cuenta y estrena Premium',
    mine: 'Tu cuenta ya tiene Premium',
    signUp: 'Crear cuenta',
    signIn: 'Entrar',
    later: 'Después del regalo, el día que Premium abra lo anunciamos en Discord.',
    laterHow: 'Después del regalo, puedes seguir con Premium con una donación en Ko-fi.',
    how: 'Ver cómo',
  },
  compare: {
    title: 'Gratis y Premium',
    label: 'Qué tiene cada plan',
    free: 'Gratis',
    premium: 'Premium',
    included: 'Incluido',
    // Una fila sin `premium` lleva una marca en esa columna.
    rows: (devices: number, profiles: number): CompareRow[] => [
      {
        name: 'Personajes',
        hint: 'Cada uno con su propio progreso.',
        free: '1',
        premium: `Hasta ${profiles}`,
      },
      {
        name: 'Dispositivos a la vez',
        hint: 'Computador, celular, tablet…',
        free: String(devices),
        premium: 'Todos',
      },
      { name: 'Anuncios', free: 'Sí', premium: 'Ninguno' },
      {
        name: 'Misiones hechas en toda la web',
        hint: 'Marca una misión en su guía y sale hecha en las checklists, los logros y las guías de Dofus.',
        free: '—',
      },
      {
        name: 'Checklists sincronizadas',
        hint: 'Marca una misión en una checklist y sale hecha en todas las que la llevan.',
        free: '—',
      },
      {
        ...premiumFeatures.import,
        free: '—',
      },
      {
        name: 'Seguir donde ibas',
        hint: 'Desde el menú de tu cuenta, vuelve a la guía o checklist que dejaste, en el paso exacto.',
        free: '—',
      },
      {
        name: 'Mi equipo',
        hint: 'El progreso de todos tus personajes cruzado: qué misiones les faltan a unos y ya hizo otro.',
        free: '—',
      },
      {
        ...premiumFeatures.planner,
        free: '—',
      },
      {
        name: 'Lista de compras',
        hint: 'Suma lo que necesitas para las misiones que te faltan y lo vas tachando mientras lo consigues.',
        free: '—',
      },
      {
        name: 'Notas en los pasos',
        hint: 'Tus propias notas en cualquier paso de una guía, solo para ti.',
        free: '—',
      },
      {
        name: 'Avisos de guías',
        hint: 'Te avisamos cuando Torre publica o actualiza una guía que sigues.',
        free: '—',
      },
      {
        ...premiumFeatures.offline,
        free: '—',
      },
      {
        ...premiumFeatures.overlay,
        free: '—',
      },
      {
        name: 'Archimonstruos',
        hint: 'Qué archimonstruos tiene cada personaje en sus piedras de alma, ordenados por zona.',
        free: '—',
      },
      {
        name: 'Checklists en grupo',
        hint: 'Una checklist compartida con tu grupo, con el progreso de cada uno.',
        free: '—',
      },
      {
        name: 'Tablero de anuncios',
        free: 'Responder',
        premium: 'Publicar y responder',
        words: true,
      },
      {
        name: 'Intercambio de almas',
        free: 'Proponer cambios',
        premium: 'Proponer y ofrecer tus repetidas',
        words: true,
      },
      {
        name: 'Temas Premium',
        hint: 'Bonta, Brâkmar y Ocre para la web, además de Amakna y Arcano.',
        free: '—',
      },
    ],
  },
  includes: {
    title: 'Qué incluye',
    profiles: {
      title: 'Un perfil por cada personaje',
      text: 'Crea un perfil para cada personaje que juegas. Cada uno guarda su propio progreso, sin mezclarse con el de los demás.',
    },
    anywhere: {
      title: 'Entra donde quieras',
      text: 'En el computador, el celular y la tablet a la vez. Nadie te cierra la sesión.',
    },
  },
  devices: {
    // `n` viene de la configuración: 2 mientras no haya cobros, 1 después (session-limit-config.ts).
    title: (n: number) =>
      `Con la cuenta gratis, tu sesión abierta en ${n} ${n === 1 ? 'dispositivo' : 'dispositivos'}`,
    text: (n: number) =>
      `Si entras en ${n === 2 ? 'un tercero' : 'otro'}, cerramos la sesión del más antiguo. Lo que marcaste allí y aún no se había guardado se queda en ese navegador: solo se sube si vuelves a entrar en él.`,
  },
  free: {
    title: 'Sigue siendo gratis',
    items: [
      'Todas las guías, completas.',
      'Las checklists, cada una con su progreso guardado en tu cuenta.',
      'Comentar en las guías.',
      'Responder a los anuncios del tablero.',
      'Proponer intercambios de almas.',
      'Los juegos y su clasificación.',
      'El Almanax, con su buscador de bonus y tu lista de ofrendas.',
    ],
  },
  faq: {
    title: 'Preguntas',
    soon: {
      q: '¿Cuándo abre Premium?',
      a: 'Muy pronto. Lo anunciamos en Discord y en esta página el día que abra.',
    },
    renews: {
      q: '¿Premium se renueva solo?',
      a: 'No. Cuando se acaba el tiempo de tu donación, tu cuenta vuelve a ser gratis. Si donas otra vez antes, se suma al que te queda.',
    },
    items: [
      {
        q: '¿Qué pasa con mis personajes si dejo Premium?',
        a: 'No se borra ninguno. El primero que creaste sigue como siempre. Los demás se pueden ver, pero no editar ni guardar progreso, hasta que vuelvas a Premium.',
      },
      {
        q: '¿Pierdo algo si me quedo en la cuenta gratis?',
        a: 'Tu personaje y todo lo que ya marcaste siguen en tu cuenta. Cuenta el límite de dispositivos de arriba, y cada checklist lleva sus misiones por su lado.',
      },
      {
        q: '¿Qué pasa con mis checklists si dejo Premium?',
        a: 'Lo que marcaste con Premium sigue hecho en todas. Desde ese día, una misión solo sale hecha en la checklist donde la marcas. Si vuelves a Premium, se juntan otra vez.',
      },
    ],
  },
} as const

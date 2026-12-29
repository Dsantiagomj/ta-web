// Textos de «Importar desde Dofus» (/cuenta/importar).
const plural = (count: number, one: string, many: string) => `${count} ${count === 1 ? one : many}`
const quests = (count: number) => plural(count, 'misión', 'misiones')

export const importStrings = {
  eyebrow: 'Tu progreso',
  title: 'Importar desde Dofus',
  lead: 'Sube capturas de tus misiones terminadas y las marcamos por ti. Se leen en tu navegador: las imágenes no se envían a ningún sitio.',
  back: 'Volver a tus personajes',
  later: 'Más tarde',
  lock: 'Importar tu progreso desde Dofus es de Premium.',
  loading: 'Cargando…',
  quests,
  howTo: {
    title: 'Cómo hacer las capturas',
    /** La ventana del juego, dibujada. Con sus nombres, como sale en él. */
    game: {
      quests: 'Misiones',
      achievements: 'Logros',
      tabs: ['En proceso', 'Terminadas', 'Ocultas'],
      groups: [
        ['Astrub', 52],
        ['Bosque Maléfico', 4],
        ['Isla de Frigost', 66],
        ['Isla de Pandala', 21],
        ['Sufokia', 15],
      ],
      open: ['Isla de Frigost', 66],
      rows: [
        ['Adopción efímera', 50],
        ['El destino', 50],
        ['La fatalidad', 50],
        ['La rivalidad', 50],
        ['Todos queremos a Anita', 50],
        ['Panecillos floreados', 60],
        ['Minas Anti-personal', 60],
        ['Caldera de carbón', 60],
        ['Pobre Kiki', 60],
        ['Agarra la garrapata', 60],
        ['Una manitas', 60],
        ['La tierra banquisa', 70],
        ['Full contact', 70],
      ],
      level: (level: number) => `Niv.${level}`,
      done: ['Seguir el camino', 'Naturaleza espiritual', 'Lágrimas de piedra'],
      chain: ['La rivalidad', 'La fatalidad', 'El destino'],
    },
    /** Lo que va entre «**» sale en negrita. */
    steps: [
      'En Dofus, abre **Misiones** y entra en **Terminadas**.',
      'Haz una captura, baja por la lista y haz otra. Así hasta el final.',
      'Súbelas aquí todas juntas. El orden no importa y las repetidas no estorban.',
    ],
    fewer: 'Para hacer menos capturas',
    fewerTips: [
      'Empieza por una captura con **todos los grupos cerrados**. Marcamos los que tengas completos y te decimos cuántas faltan en los demás.',
      'También leemos la ventana de **Logros**, en «Personaje». Cada logro de misiones conseguido marca las suyas, y una categoría al 100 % las marca todas.',
      'Al leer una misión marcamos las que hacían falta para llegar a ella.',
    ],
  },
  character: {
    legend: '¿A qué personaje?',
    one: 'Se marcarán en',
    for: 'Para',
    change: 'Cambiar',
    changeLabel: (name: string) => `Para «${name}». Cambiar de personaje`,
    ready: 'Listo',
    some: (shown: number, total: number) =>
      `Salen ${shown} de ${total}. Busca por nombre, clase o servidor.`,
  },
  upload: {
    drop: 'Arrastra aquí tus capturas',
    dropNow: 'Suelta aquí tus capturas',
    paste: { before: 'Arrástralas al mapa o pégalas con', keys: 'Ctrl V' },
    formats: 'En español, en PNG, JPG o WebP.',
    choose: 'Elegir imágenes',
    notImages: 'Eso no es una imagen. Sube PNG, JPG o WebP.',
    repeated: (count: number) =>
      count === 1 ? 'Una captura ya estaba.' : `${count} capturas ya estaban.`,
  },
  map: {
    of: (have: number, total: number) => `${have} de ${total}`,
    mark: (name: string, have: number, total: number) =>
      `${name}: ${have < total ? `${have} de ${total} misiones` : quests(have)}`,
  },
  zone: {
    close: 'Cerrar',
    untick: 'Desmarca la que no hayas hecho.',
    missing: (have: number, total: number) =>
      `${have} de ${total}. Para las que faltan, abre el grupo en el juego y sube sus capturas.`,
  },
  captures: {
    title: 'Tus capturas',
    more: 'Añadir más',
    restart: 'Empezar de nuevo',
    reading: (at: number, total: number) => `Leyendo ${at} de ${total}. Puedes seguir añadiendo.`,
    read: (count: number) => `${plural(count, 'captura leída', 'capturas leídas')}.`,
    alt: (n: number) => `Captura ${n}`,
    remove: (n: number) => `Quitar la captura ${n}`,
    retry: 'Reintentar',
    retryLabel: (n: number) => `Reintentar la captura ${n}`,
    yes: 'Sí',
    yesLabel: (question: string, n: number) => `Sí. ${question} Captura ${n}`,
    queued: 'En cola',
    readingOne: 'Leyendo…',
    failed: 'No pudimos leerla',
    failedHint: 'Revisa tu conexión y vuelve a intentarlo.',
    unknown: 'No la reconocemos',
    unknownHint: 'Tiene que verse la ventana de Misiones o la de Logros, con el juego en español.',
    inProgress: 'Son misiones en proceso',
    inProgressHint: 'Entra en «Terminadas» y repite la captura.',
    account: 'Son los logros de toda la cuenta',
    accountHint: 'Cámbialo a «Personaje» y repite la captura.',
    hiddenTab: (question: string) => `No se ve la pestaña entera. ${question}`,
    asks: {
      'no-tab': '¿Son misiones terminadas?',
      'no-scope': '¿Son los logros de tu personaje?',
    } as Record<string, string>,
    questsRead: (count: number) => `${quests(count)} ${count === 1 ? 'leída' : 'leídas'}`,
    rowsToCheck: (count: number) => `${plural(count, 'fila', 'filas')} por revisar.`,
    groups: (count: number) => plural(count, 'grupo', 'grupos'),
    groupsHint: 'Sirve para saber cuántas faltan.',
    achievements: (count: number) =>
      count === 0
        ? 'Ningún logro de misiones conseguido'
        : plural(count, 'logro conseguido', 'logros conseguidos'),
    pending: (count: number) => `${plural(count, 'pendiente', 'pendientes')}, sin marcar.`,
    complete: (names: string) => `Al 100 %: ${names}.`,
  },
  result: {
    waiting: 'Leyendo tus capturas',
    waitingHint: 'La primera tarda un poco más: se descarga el lector.',
    nothing: 'Aún no hay nada que marcar',
    nothingHint: 'Mira qué pasó con cada captura y prueba con otra.',
    title: 'Lo que vamos a marcar',
    unit: (count: number) => (count === 1 ? 'misión' : 'misiones'),
    why: {
      read: (count: number) => plural(count, 'leída', 'leídas'),
      achievement: (count: number) => `${count} por tus logros`,
      group: (count: number) =>
        `${count} de ${count === 1 ? 'un grupo completo' : 'grupos completos'}`,
      before: (count: number) => `${plural(count, 'anterior', 'anteriores')} a otras`,
    },
    bar: 'Misiones terminadas que ya tenemos',
    all: (total: number) => `Están las ${total} que el juego da por terminadas.`,
    missing: (total: number, missing: number) =>
      `El juego da por terminadas ${total}. ${missing === 1 ? 'Falta 1' : `Faltan ${missing}`} por leer.`,
    doubts: 'Revisa estas',
    doubtsHint: 'No se leyeron bien. Marca solo las que coincidan.',
    rowRead: (text: string) => (text ? `Se leyó «${text}»` : 'Fila sin leer'),
    is: (name: string) => `Es «${name}»`,
    noName: 'No sabemos qué misión es. Prueba con una captura donde se vea entera.',
    gaps: 'Lo que falta por leer',
    gapsHint:
      'Abre estos grupos en el juego y sube sus capturas. Puedes importar ya y completar otro día.',
    unseen: (count: number) =>
      `${count === 1 ? 'Falta 1 misión' : `Faltan ${count} misiones`} en grupos que no salen en tus capturas.`,
    of: (have: number, total: number) => `${have} de ${total}`,
    list: 'Todas las misiones',
    listHint: 'Abre una zona, aquí o en el mapa, y desmarca la que no hayas hecho.',
    otherGroup: 'Otras misiones',
    achievements: 'Logros conseguidos',
    level: (level: number) => `Nivel ${level}`,
    reason: {
      group: 'grupo completo',
      achievement: 'por un logro',
      before: 'anterior',
    } as Record<string, string | undefined>,
  },
  save: {
    into: (name: string) => `En «${name}». Podrás deshacerlo.`,
    reading: 'Leyendo…',
    submit: (count: number) => `Importar ${quests(count)}`,
    saving: 'Importando…',
    failed: 'No pudimos importarlas. Inténtalo otra vez.',
    session: 'Tu sesión ya no vale. Entra otra vez.',
    readOnly: (name: string) => `«${name}» no guarda progreso sin Premium. Elige otro personaje.`,
    full: (name: string) => `«${name}» ya no tiene sitio para más progreso.`,
  },
  done: {
    /** Detrás del número. */
    unit: (count: number) => (count === 1 ? 'misión marcada' : 'misiones marcadas'),
    allThere: 'Ya las tenías todas',
    body: (name: string) => `Salen hechas en las guías, los logros y las checklists de «${name}».`,
    already: (count: number) =>
      `${count === 1 ? 'Otra ya estaba hecha' : `Otras ${count} ya estaban hechas`} y se quedan como estaban.`,
    none: (name: string) => `Todas estaban hechas en «${name}»: no cambió nada.`,
    undo: 'Puedes deshacer la importación durante 30 días en Cuenta › Personajes.',
    more: 'Importar más',
    next: 'Continuar',
    characters: 'Ver mis personajes',
  },
} as const

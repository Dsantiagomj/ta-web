// Los textos del Planificador de Dofus (PREM-10). Solo texto: los usan la página, la isla y los
// enlaces de la cabecera y de la guía del Dofus, sin arrastrar nada más.

export const PLANNER_HREF = '/planificador'

export const plannerStrings = {
  /** El enlace del menú de Dofus. */
  menuLink: 'Planificador',
  /** El enlace de la cabecera de una guía de Dofus. */
  planThis: 'Planificar este Dofus',
  title: 'Planificador de Dofus',
  eyebrow: 'Premium',
  lead: 'Elige los Dofus que quieres y te armamos la ruta: solo las misiones que le faltan a tu personaje, en el orden en que se pueden hacer, juntas por zona para viajar menos, con las mazmorras que se repiten hechas una sola vez y la lista de los objetos que vas a necesitar.',
  pick: {
    title: 'Tus Dofus',
    /** «Progreso de <personaje>»: el nombre va en negrita, aparte. */
    whoPrefix: 'Progreso de ',
    hint: 'Pulsa un Dofus para añadirlo a la ruta o quitarlo.',
    left: (left: number, rows: number) => `Te faltan ${left} de ${rows}`,
    complete: 'Completo',
  },
  lock: 'Elige tus Dofus y te armamos la ruta con lo que te falta y la lista de lo que vas a necesitar.',
  route: {
    title: 'Tu ruta',
    nonePicked: 'Elige al menos un Dofus y aquí sale la ruta.',
    nothingLeft: 'No te falta ninguna misión de estos Dofus. ¡A por el siguiente!',
    stop: (n: number) => `Parada ${n}`,
    noPlace: 'Sin lugar fijo',
    together: 'Mazmorras juntas',
    saves: (k: number) => `Te ahorras ${k} ${k === 1 ? 'pasada' : 'pasadas'}`,
    /** Las palabras con plural del resumen y de cada parada. */
    quest: ['misión', 'misiones'] as const,
    stopWord: ['parada', 'paradas'] as const,
    run: ['pasada', 'pasadas'] as const,
    dungeon: ['mazmorra', 'mazmorras'] as const,
    /** «<N misiones> en <M paradas>». */
    sumIn: ' en ',
    /** «<N misiones> y <D mazmorras> en <M paradas>». */
    sumAnd: ' y ',
    /** «. Juntando las misiones… te ahorras <K pasadas>.» */
    sumSaved: '. Juntando las misiones que piden la misma mazmorra te ahorras ',
    sumEnd: '.',
    step1:
      'Empieza estas misiones y avanza cada una hasta que su guía te mande a la mazmorra. Todavía no entres.',
    step2: 'Con todas activas, haz cada mazmorra una sola vez: cuenta para todas a la vez.',
    step3: 'Sigue cada misión hasta el final y márcala arriba.',
    runLine: (n: number, names: string) => `Una vez, cuenta para ${n} misiones: ${names}`,
    runDone: (name: string) => `${name} hecha`,
    dungeons: 'Mazmorras',
    requirement: 'Requisito',
    requirementHint: 'No es de estos Dofus, pero hay que hacerla antes',
    forDofus: (names: string) => `Para ${names}`,
    level: (n: number) => `Nivel ${n}`,
    levelNone: 'Nivel —',
    did: (n: number) => `Ya hechas de estos Dofus (${n})`,
    undo: 'Desmarcar',
    undoLabel: (name: string) => `Desmarcar «${name}»`,
  },
  /** La parada «Antes de empezar»: las mazmorras que piden los Dofus y ninguna misión. */
  before: {
    tag: 'Antes de empezar',
    title: 'Mazmorras de tus Dofus',
    lead: 'Tus Dofus piden estas mazmorras y ninguna misión de la ruta te manda a ellas.',
    byLevel: 'Una de estas, según tu nivel',
    levelName: 'según tu nivel',
    doneLabel: (name: string) => `Marcar «Mazmorra ${name}» como hecha`,
    toast: (name: string) => `Mazmorra ${name} hecha`,
    toastLevel: 'Mazmorra de tu nivel hecha',
    did: (n: number) => `Mazmorras hechas (${n})`,
    undo: 'Desmarcar',
    undoLabel: (name: string) => `Desmarcar «Mazmorra ${name}»`,
    option: (range: string | undefined, name: string) => (range ? `${range} · ${name}` : name),
  },
  /** Las dos vistas, bajo «Tus Dofus». */
  tabs: {
    label: 'Vista',
    route: 'Tu ruta',
    shop: 'Lista de compras',
  },
  /** Antes del último de una lista: «A, B y C». */
  and: ' y ',
  shop: {
    nonePicked: 'Elige al menos un Dofus y aquí sale lo que necesitas.',
    noNeeds: 'Las misiones que te faltan no piden ningún objeto.',
    /** «Te faltan <N objetos> para <las M misiones> de tu ruta que piden algo. Marca …» */
    sumLead: 'Te faltan ',
    object: ['objeto', 'objetos'] as const,
    sumFor: ' para ',
    questsFor: (m: number) => (m === 1 ? 'la misión' : `las ${m} misiones`),
    sumEnd: (m: number) =>
      `${m === 1 ? ' de tu ruta que pide algo' : ' de tu ruta que piden algo'}. Marca lo que ya tienes.`,
    allHave: 'Ya tienes todo lo que piden las misiones de tu ruta.',
    order: 'Ordenar',
    byStop: 'Por parada',
    together: 'Todo junto',
    before: (n: number) => `Antes de la parada ${n}`,
    copy: 'Copiar lo que falta',
    copied: 'Lista copiada',
    copyFailed: 'No se pudo copiar la lista. Selecciónala aquí y cópiala a mano.',
    copyTitle: (name: string | null) => (name ? `Lista de compras de ${name}` : 'Lista de compras'),
    /** «<faltan> × <nombre>»: sin número cuando la nota no dice cuántos. */
    times: ' ×',
    forQuests: 'Para ',
    gotIt: (name: string, total: number | null) =>
      `Ya tengo ${total && total > 1 ? `las ${total} de ` : ''}${name}`,
    have: (name: string) => `Ya tienes ${name}`,
    howMany: 'Cuántas tienes',
    howManyOf: (name: string) => `Cuántas tienes de ${name}`,
    less: 'Una menos',
    more: 'Una más',
    of: (total: number) => `de ${total}`,
    gotList: (n: number) => `Ya lo tienes (${n})`,
    ungot: 'Desmarcar',
    ungotLabel: (name: string) => `Desmarcar «${name}»`,
    foot: 'Cuando marcas una misión como hecha, lo que pedía sale de la lista.',
  },
} as const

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
  lead: 'Elige los Dofus que quieres y te armamos la ruta: solo las misiones que le faltan a tu personaje, en el orden en que se pueden hacer, juntas por zona para viajar menos y con las mazmorras que se repiten hechas una sola vez.',
  pick: {
    title: 'Tus Dofus',
    /** «Progreso de <personaje>»: el nombre va en negrita, aparte. */
    whoPrefix: 'Progreso de ',
    hint: 'Pulsa un Dofus para añadirlo a la ruta o quitarlo.',
    hintLocked: 'Los que eliges aparecen en tu ruta.',
    left: (left: number, rows: number) => `Te faltan ${left} de ${rows}`,
    complete: 'Completo',
  },
  lock: 'Elige tus Dofus y te armamos la ruta con lo que te falta.',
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
    /** «<N misiones> en <M paradas>». */
    sumIn: ' en ',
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
} as const

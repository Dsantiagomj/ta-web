// Los textos de «Resumen», la primera pestaña de /cuenta (DESIGN.md, `/cuenta`), aprobados con el
// prototipo navegacion (2026-12-25).
const andMore = (names: readonly string[]) =>
  names.length > 2
    ? `${names[0]}, ${names[1]} y más gente`
    : names.join(names[1]?.match(/^(i|hi(?!e))/i) ? ' e ' : ' y ')

export const resumenStrings = {
  pending: {
    title: 'Pendiente de ti',
    none: ['Todo al día.', 'Cuando alguien te escriba o te haga una oferta, sale aquí.'],
    asked: (name: string, target: string) => `${name} quiere unirse a tu grupo de ${target}`,
    replied: (name: string, target: string) => `${name} te contestó en ${target}`,
    added: (name: string, target: string) => `${name} te sumó a su grupo de ${target}`,
    countered: (name: string) => `${name} contestó a tu oferta de almas`,
    guide: (title: string) => `Torre actualizó la guía «${title}»`,
    board: 'Tablero',
    trades: 'Intercambio de almas',
    toAnswer: (left: string, one: boolean) =>
      `te ${one ? 'queda' : 'quedan'} ${left} para contestar`,
    what: (note: string) => `Qué cambió: ${note}`,
    answer: 'Responder',
    offer: 'Ver oferta',
    open: 'Abrir',
    read: 'Ver guía',
    more: {
      board: 'Hay más en el tablero',
      trades: 'Hay más en tus cambios',
      guides: 'Hay más en tus guías guardadas',
    },
  },
  yours: 'Tu gente y tus guías',
  board: {
    title: 'Tablero',
    all: 'Abrir el tablero',
    mine: 'Tu anuncio',
    inside: (name: string) => `Vas en el grupo de ${name}`,
    replied: (name: string) => `Le escribiste a ${name}`,
    lock: 'Publicar tus anuncios es de Premium.',
    none: ['Todavía no has respondido a ningún anuncio.', 'Ver quién busca gente'],
  },
  trades: {
    title: 'Intercambio de almas',
    all: 'Ver mis cambios',
    with: (name: string) => `Con ${name}`,
    accepted: 'Aceptado: queda hacerlo en el juego',
    none: ['Todavía no tienes intercambios.', 'Ver con quién encajas'],
  },
  groups: {
    title: 'Grupos',
    all: 'Ver las checklists',
    /** «Grupo del Dofus Silvestre»; las demás («Rush de todos los Dofus»), por su nombre. */
    of: (name: string) => (name.startsWith('Dofus ') ? `Grupo del ${name}` : name),
    with: (names: readonly string[]) => `Vas con ${andMore(names)}`,
    alone: 'Todavía no entró nadie más',
    step: (n: number) => `paso ${n}`,
    lock: 'Entrar en un grupo es gratis. Crear el tuyo es de Premium.',
    none: ['Haz una checklist con tus amigos y vean el avance de todos.', 'Ver las checklists'],
  },
  guides: {
    title: 'Guías guardadas',
    all: 'Ver todas',
    updated: 'Hay una versión nueva',
    current: 'Al día',
    lock: 'Guarda guías para leerlas sin conexión.',
    none: ['Guarda una guía y léela sin conexión.', 'Ver las guías'],
  },
} as const

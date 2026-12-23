// Los textos del tablero de anuncios (DESIGN.md, Notice board). Un segundo idioma sería traducir
// este módulo y button-strings.ts.
export const boardStrings = {
  title: 'Buscar gente',
  close: 'Cerrar',
  back: 'Volver a los anuncios',
  cancel: 'Cancelar',
  open: { form: 'Nuevo anuncio', post: 'Anuncio', inside: 'Conversación' },
  publish: 'Publicar anuncio',
  /** Del panel a la página del tablero, y cómo se llama allí la vuelta. */
  grow: 'Ver en grande',
  all: 'Ver todos los anuncios',
  backTo: {
    step: (step: number, checklist: string) => `Volver al paso ${step} de ${checklist}`,
    guide: (name: string) => `Volver a ${name}`,
  },
  tabs: {
    label: 'Qué anuncios ver',
    here: { step: 'Este paso', guide: 'Esta misión' },
    mine: 'Los míos',
    unread: 'Con respuestas nuevas',
  },
  /** Dónde se está: el paso de una checklist o la guía. */
  step: (step: number, name: string) => `Paso ${step} · ${name}`,
  stepOf: (checklist: string, step: number) => `${checklist}, paso ${step}`,
  server: (name: string | null) => (name ? `En ${name}` : 'En todos los servidores'),
  kinds: { dungeon: 'Mazmorra', quest: 'Misión', step: 'Paso' },
  level: (level: number) => `Niv. ${level}`,
  /** Quién busca, en corto: «Lin, Ocra 200». */
  author: (name: string, rest: string) => (rest ? `${name}, ${rest}` : name),
  mine: 'Tu anuncio',
  replied: 'Te respondieron',
  /** En una lista, un anuncio propio con gente que escribió y no va en el grupo. */
  canAdd: (names: string[]) =>
    names.length > 2
      ? `Puedes sumar a ${names[0]}, a ${names[1]} y a más gente`
      : `Puedes sumar a ${names.join(' y a ')}`,
  spots: {
    expired: 'Caducó',
    full: 'Completo',
    one: 'Falta 1',
    many: (n: number) => `Faltan ${n}`,
  },
  left: {
    hour: 'Caduca en menos de 1 hora',
    hours: (n: number) => `Caduca en ${n} h`,
    day: 'Caduca en 1 día',
    days: (n: number) => `Caduca en ${n} días`,
  },
  none: {
    step: 'Todavía nadie busca gente para este paso.',
    guide: 'Todavía nadie busca gente para esta misión.',
    first: 'Publica el primer anuncio.',
  },
  noneMine: {
    lead: 'Todavía no tienes conversaciones.',
    premium: 'Aquí quedan tus anuncios y los que respondas.',
    free: 'Aquí quedan los anuncios que respondas.',
  },
  loading: 'Cargando anuncios…',
  more: 'Ver más anuncios',
  loadingMore: 'Cargando…',
  failed: 'No se pudieron cargar los anuncios.',
  retry: 'Reintentar',

  /** Publicar con una cuenta gratis. */
  gate: {
    title: 'Publicar anuncios es de Premium',
    text: 'Con Premium publicas el tuyo y te avisamos cuando alguien responda. Con tu cuenta gratis puedes responder a los de los demás.',
    premium: 'Ver Premium',
    list: 'Ver quién busca gente',
  },
  form: {
    what: 'Para qué',
    other: 'Elegir otra cosa',
    kinds: { dungeon: 'Mazmorra', quest: 'Misión entera', step: 'Paso entero' },
    needed: 'Cuánta gente falta',
    less: 'Uno menos',
    more: 'Uno más',
    body: 'Mensaje',
    placeholder: 'Cuándo te conectas, con qué clase vas, qué te falta',
    as: 'Publicas como',
    where: {
      dungeon: 'Sale en todos los pasos y misiones que piden esta mazmorra, y en el tablero.',
      quest: 'Sale en la guía de la misión, en los pasos que la piden y en el tablero.',
      step: 'Sale en este paso y en el tablero.',
    },
    lasts: 'Dura 3 días y lo puedes renovar.',
    submit: 'Publicar',
    submitting: 'Publicando…',
    loading: 'Abriendo el formulario…',
    already: 'Ya tienes un anuncio para esto.',
    alreadyHow: 'Puedes renovarlo o borrarlo desde ahí.',
    openIt: 'Abrir tu anuncio',
    done: 'Publicado. Te avisamos cuando alguien responda.',
  },
  /** Con quién se escribe. */
  who: {
    character: 'Tu personaje',
    level: 'Tu nivel, de 1 a 200',
    server: 'Tu servidor',
    pickServer: 'Elige tu servidor',
    none: 'Para escribir en el tablero, tu personaje necesita una clase.',
    pickClass: 'Elegir mi clase',
    errors: {
      level: 'Pon tu nivel, de 1 a 200.',
      server: 'Elige el servidor de tu personaje.',
      saveServer: 'No se pudo guardar tu servidor. Prueba otra vez.',
    },
  },
  thread: {
    loading: 'Cargando el anuncio…',
    failed: 'No se pudo cargar el anuncio.',
    gone: 'Este anuncio ya no está.',
    you: 'Tú',
    youWith: (name: string) => `Tú, con ${name}`,
    team: {
      me: 'tú',
      onlyMe: 'Vas tú',
      one: (name: string) => `Va ${name}`,
      many: (names: string, last: string) => `Van ${names} y ${last}`,
    },
    label: 'Conversación',
    news: 'Nuevo',
    before: 'Ver mensajes anteriores',
    ago: {
      now: 'ahora',
      minutes: (n: number) => `hace ${n} min`,
      hours: (n: number) => `hace ${n} h`,
      yesterday: 'ayer',
      days: (n: number) => `hace ${n} días`,
    },
    joined: {
      byMe: (name: string) => `Sumaste a ${name} al grupo`,
      me: (author: string) => `${author} te sumó al grupo`,
      other: (author: string, name: string) => `${author} sumó a ${name} al grupo`,
    },
    left: 'El grupo cambió: quedó una plaza libre',
    quiet: {
      mine: 'Aún no responde nadie. Cuando alguien escriba, te avisamos en la web y desde aquí podrás sumar a esa persona al grupo.',
      replied: (author: string) => `Ya hay conversación. La leen ${author} y quienes responden.`,
      nobody: (author: string) =>
        `Nadie ha respondido todavía. La conversación solo la leen ${author} y quienes respondan.`,
    },
    /** Quien ya escribió y espera a que lo sumen: pidió entrar, o escribió otra cosa. */
    pending: {
      asked: (author: string) =>
        `Le pediste a ${author} unirte al grupo. Cuando te sume, lo verás aquí.`,
      wrote: (author: string) => `${author} ya puede sumarte al grupo. Si lo hace, lo verás aquí.`,
    },
    /** Lo mismo, para el autor. */
    waiting: {
      label: 'Puedes sumar al grupo',
      asked: (name: string) => `${name} quiere unirse`,
      wrote: (name: string) => `${name} te escribió`,
      more: 'También te escribió más gente: está en la conversación.',
    },
    /** La guía que se llama como lo que se busca. */
    guide: 'Guía de la misión',
    full: {
      title: 'Grupo completo.',
      text: 'Ya no sale en el tablero. La conversación sigue abierta para quienes van.',
      mine: 'Ya no sale en el tablero. Si todavía te falta alguien, ábrelo otra vez.',
      spot: 'Ya no sale en el tablero, aunque quedó una plaza libre. Ábrelo si quieres que entre alguien más.',
    },
    expired: {
      title: 'Este anuncio caducó.',
      mine: 'Nadie nuevo puede responder. Lo escrito se queda aquí una semana.',
      text: 'Lo escrito se queda aquí una semana.',
    },
    removed: {
      open: 'Ya no vas en este grupo. Puedes seguir escribiendo mientras el anuncio esté abierto.',
      full: 'Ya no vas en este grupo y está completo: puedes leer la conversación, pero no escribir. Si se abre otra vez, podrás escribir.',
    },
    join: (name: string) => `Sumar a ${name}`,
    complete: 'Grupo completo',
    reopen: 'Volver a abrir',
    again: 'Publicar otra vez',
  },
  menu: {
    label: (what: string) => `Más opciones: ${what}`,
    mine: 'tu anuncio',
    renew: 'Renovar 3 días más',
    delete: 'Borrar anuncio',
    remove: (name: string) => `Quitar a ${name} del grupo`,
    reportPost: 'Reportar anuncio',
    report: 'Reportar',
    reported: 'Ya lo reportaste',
    block: (name: string) => `Bloquear a ${name}`,
  },
  ask: {
    label: 'Confirmar',
    delete: ['¿Borrar tu anuncio? La conversación se borra para todos.', 'Borrar'],
    full: [
      '¿Ya están todos? El anuncio sale del tablero y la conversación sigue abierta para ustedes.',
      'Sí, completo',
    ],
    block: (name: string) =>
      `¿Bloquear a ${name}? No verás sus anuncios ni sus mensajes, y no podrá responder a los tuyos. No se lo decimos.`,
    blockYes: 'Bloquear',
    remove: (name: string, full: boolean) =>
      `¿Quitar a ${name} del grupo? Su plaza queda libre${
        full
          ? '. El grupo sigue completo hasta que lo abras, y mientras tanto no podrá escribir.'
          : ' y puede seguir escribiendo mientras el anuncio esté abierto.'
      }`,
    removeYes: 'Quitar',
  },
  done: {
    renew: 'Renovado. Dura 3 días más.',
    reopen: 'Tu anuncio vuelve a salir en el tablero.',
    full: 'Grupo completo. El anuncio ya no sale en el tablero.',
    join: (name: string) => `${name} va contigo.`,
    remove: (name: string) => `${name} ya no va en el grupo.`,
    delete: 'Anuncio borrado.',
    block: (name: string) => `Bloqueaste a ${name}. Lo puedes deshacer en Mi cuenta.`,
    reply: (name: string) => `${name} lo verá al entrar en la web. Te avisamos cuando conteste.`,
  },
  say: {
    label: 'Tu mensaje',
    replyLabel: 'Tu respuesta',
    placeholder: 'Escribe un mensaje',
    replyPlaceholder: 'O escribe cuándo puedes y con qué clase vas',
    join: 'Quiero unirme',
    /** El mensaje que manda ese botón. */
    joinText: 'Quiero unirme al grupo.',
    joinHint: (author: string) => `Si ${author} te suma, ocupas una plaza del grupo.`,
    as: 'Escribes como',
    replyAs: 'Respondes como',
    send: 'Enviar',
    reply: 'Responder',
    sending: 'Enviando…',
  },
  report: {
    thanks: 'Gracias. Torre lo verá en el panel.',
    unopened: 'No se pudo abrir. Prueba otra vez.',
  },
  /** Por qué no se pudo: el código del servidor, o el estado si no trae. */
  errors: {
    signedOut: 'Tu sesión se cerró. Entra otra vez y prueba.',
    premium_required: 'Publicar y renovar anuncios es de Premium.',
    character_required: 'Elige primero la clase de tu personaje.',
    server_required: 'Elige el servidor de tu personaje.',
    level_required: 'Pon tu nivel, de 1 a 200.',
    character_fixed:
      'Ya escribes aquí con otro de tus personajes, así que sigues con él. Tu mensaje sigue aquí: envíalo otra vez.',
    too_many_open:
      'Ya tienes 5 anuncios abiertos. Borra uno o márcalo como completo para publicar otro.',
    already_posted: 'Ya tienes otro anuncio abierto para esto.',
    unknown_target: 'Eso ya no está en la web. Elige otra cosa.',
    closed: 'El anuncio caducó y la conversación quedó cerrada.',
    publish: {
      blocked: 'No puedes publicar en el tablero.',
      limit: 'Has publicado muchos anuncios hoy. Prueba mañana.',
      failed: 'No se pudo publicar. Lo que escribiste sigue aquí: prueba otra vez.',
    },
    message: {
      blocked: 'No puedes escribir en el tablero.',
      limit: 'Has escrito muchos mensajes seguidos. Prueba más tarde.',
      full: 'El grupo ya está completo.',
      failed: 'No se pudo enviar. Tu mensaje sigue aquí: prueba otra vez.',
    },
    change: {
      blocked: 'No puedes cambiar tu anuncio.',
      limit: 'Has hecho muchos cambios seguidos. Espera un minuto.',
      full: 'Ya no queda sitio en el grupo.',
      failed: 'No se pudo guardar. Prueba otra vez.',
    },
    report: {
      own: 'No puedes reportar lo que escribiste tú.',
      limit: 'Has reportado mucho en la última hora. Prueba más tarde.',
      gone: 'Eso ya no está.',
      failed: 'No se pudo enviar. Prueba otra vez.',
    },
  },
} as const

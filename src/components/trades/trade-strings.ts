// Los textos de un intercambio y su conversación (DESIGN.md, Soul trades): bajan al abrir el primero.
export const tradeDetailStrings = {
  title: (name: string) => `Cambio con ${name}`,
  with: (name: string) => `Con tu personaje ${name}`,
  failed: 'No se pudo cargar el intercambio.',
  gone: 'Este intercambio ya no está.',
  /** Quien ya confirmó no puede deshacerlo aquí: qué poner a mano en su lista. */
  lost: 'Tu lista del Ocre se queda como al confirmar. Si al final no hicieron el cambio en el juego, corrígela a mano. Antes de confirmar tenías:',
  none: 'ninguna',
  ask: {
    accept: (name: string, gets: string, gives: string) =>
      `¿Aceptas? Recibes ${gets} y das ${gives}. Las tuyas quedan guardadas para ${name} hasta que lo hagan en el juego.`,
    acceptFree: (gets: string, gives: string) => `¿Aceptas? Recibes ${gets} y das ${gives}.`,
    acceptYes: 'Aceptar',
    reject: (name: string) =>
      `¿Rechazar la oferta? ${name} lo verá. Si te interesa solo una parte, puedes hacer una contraoferta.`,
    rejectYes: 'Rechazar',
    withdraw: (name: string) => `¿Retirar tu oferta? ${name} ya no podrá aceptarla.`,
    withdrawYes: 'Retirar',
    cancel: (name: string) =>
      `¿Cancelar el cambio? ${name} lo verá. Tus cantidades no cambian y tus almas vuelven a ofrecerse.`,
    cancelYes: 'Cancelar el cambio',
    not_done: (name: string) =>
      `¿No lo hicieron? El cambio se cierra y ${name} lo verá. Tus cantidades no cambian.`,
    not_doneYes: 'No lo hicimos',
    confirm: '¿Ya hicieron el cambio en el juego? Tu lista del Ocre queda así:',
    confirmSame: '¿Ya hicieron el cambio en el juego? Tu lista del Ocre se queda como está.',
    confirmYes: 'Sí, actualizar mi lista',
  },
  effects: {
    marked: 'te faltaba → la tienes',
    missing: 'te vuelve a faltar',
    counts: (before: number, after: number) => `${before} → ${after}`,
    free: 'Las que das siguen marcadas: sin Premium no se cuentan las repetidas.',
    final: 'Cuando confirmen los dos, ya no se puede deshacer.',
  },
  buttons: {
    accept: 'Aceptar',
    counter: 'Contraoferta',
    reject: 'Rechazar',
    withdraw: 'Retirar oferta',
    confirm: 'Ya lo hicimos',
    notDone: 'No lo hicimos',
    cancel: 'Cancelar el cambio',
    copy: (name: string) => `Copiar «${name}»`,
    undo: 'Deshacer',
    undoList: 'Deshacer en mi lista',
    again: 'Hacer otra oferta',
  },
  state: {
    due: 'Te toca responder',
    changed: (name: string, what: string) => `${name} cambió la oferta: ${what}.`,
    time: (left: string) => `Tienes ${left}; después caduca.`,
    broken: 'Esta oferta ya no se puede aceptar',
    theyMiss: (name: string, souls: string) => `${name} ya no tiene ${souls}.`,
    youMiss: (souls: string) => `Ya no te sobra ${souls}.`,
    fix: 'Haz una contraoferta sin eso.',
    waiting: (name: string) => `Le toca a ${name}`,
    waitingText: (left: string) => `Tiene ${left} para contestar. Te avisamos en la web.`,
    waitingBroken: (name: string) =>
      `Algo de tu oferta ya no está: ${name} no podrá aceptarla. Retírala y haz otra.`,
    accepted: 'Aceptado: hagan el cambio en el juego',
    theySay: (name: string) => `${name} dice que ya lo hicieron`,
    acceptedText: (server: string, left: string) =>
      `Queden por aquí y háganlo en ${server}, en la ventana de intercambio del juego. El plazo termina en ${left}.`,
    confirmed: (name: string) => `Falta que confirme ${name}`,
    confirmedText: (left: string) =>
      `Tu lista ya está al día. Si no confirma en ${left}, se cierra solo.`,
    done: ['Cambio hecho', 'Tu lista del Ocre ya está al día.'],
    rejected: ['Oferta rechazada', 'Pueden hacerse otra cuando quieran.'],
    withdrawn: ['Oferta retirada', 'Pueden hacerse otra cuando quieran.'],
    cancelled: ['Cambio cancelado', 'Tus cantidades no cambiaron.'],
    cancelledLate: ['Cambio cancelado', 'Tu lista se queda como la dejaste al confirmar.'],
    expired: ['La oferta caducó', 'Nadie contestó a tiempo.'],
    unconfirmed: {
      me: (name: string) =>
        [
          `Cerrado sin la confirmación de ${name}`,
          'Tu lista se queda como la dejaste al confirmar.',
        ] as const,
      undone: (name: string) =>
        [
          `Cerrado sin la confirmación de ${name}`,
          'En tu lista no queda nada de este cambio.',
        ] as const,
      them: ['Cerrado sin tu confirmación', 'Tu lista no cambió: si lo hicieron, márcalo en ella.'],
    },
    disputed: {
      me: (name: string) =>
        [
          `${name} dice que no lo hicieron`,
          `Habla con ${name}. Si no hubo cambio, deshaz lo que se anotó en tu lista.`,
        ] as const,
      undone: (name: string) =>
        [
          `${name} dice que no lo hicieron`,
          'En tu lista no queda nada de este cambio. Si fue un error, escríbanse y hagan otra oferta.',
        ] as const,
      them: [
        'Dijiste que no lo hicieron',
        'Tu lista no cambió. Si fue un error, escríbanse y hagan otra oferta.',
      ],
    },
  },
  side: {
    souls: (n: number) => (n === 1 ? '1 alma' : `${n} almas`),
    gone: 'Ya no entra',
    theyMiss: (name: string) => `${name} ya no la tiene`,
    youMiss: 'Ya no te sobra',
    added: 'Nueva en la oferta',
    was: (n: number) => `Antes ${n}`,
    have: 'Ya la tienes',
    miss: 'Te falta',
    times: (n: number) => `×${n}`,
    timesLabel: (n: number) => (n === 1 ? 'una' : `${n} veces`),
  },
  talk: {
    title: 'Conversación',
    who: (name: string) => `solo la leen ${name} y tú`,
    news: 'Nuevo',
    before: 'Ver mensajes anteriores',
    loadingMore: 'Cargando…',
    you: 'Tú',
    closed: 'La conversación se cerró. Se puede leer 7 días desde entonces.',
  },
  events: {
    offer: ['Le ofreciste un cambio', (name: string) => `${name} te ofreció un cambio`],
    counter: ['Hiciste una contraoferta', (name: string) => `${name} hizo una contraoferta`],
    accept: ['Aceptaste el cambio', (name: string) => `${name} aceptó el cambio`],
    reject: ['Rechazaste la oferta', (name: string) => `${name} rechazó la oferta`],
    withdraw: ['Retiraste la oferta', (name: string) => `${name} retiró la oferta`],
    cancel: ['Cancelaste el cambio', (name: string) => `${name} canceló el cambio`],
    confirm: ['Confirmaste que lo hicieron', (name: string) => `${name} confirmó que lo hicieron`],
    undo: ['Deshiciste tu confirmación', (name: string) => `${name} deshizo su confirmación`],
    not_done: ['Dijiste que no lo hicieron', (name: string) => `${name} dice que no lo hicieron`],
  } satisfies Record<string, readonly [string, (name: string) => string]>,
  changes: {
    getsMore: (souls: string) => `recibes también ${souls}`,
    getsLess: (souls: string) => `ya no recibes ${souls}`,
    givesMore: (souls: string) => `das también ${souls}`,
    givesLess: (souls: string) => `ya no das ${souls}`,
  },
  say: {
    label: 'Tu mensaje',
    placeholder: 'Escribe un mensaje',
    meet: 'Di cuándo y dónde quedan',
    as: 'Escribes como',
    send: 'Enviar',
    sending: 'Enviando…',
    failed: 'No se pudo enviar. Tu mensaje sigue aquí: prueba otra vez.',
  },
  countered: (name: string) => `${name} cambió la oferta. Te toca responder.`,
  done: {
    accept: (name: string) => `Aceptado. ${name} lo verá al entrar en la web.`,
    reject: 'Oferta rechazada.',
    withdraw: 'Oferta retirada.',
    cancel: 'Cambio cancelado. Tus almas vuelven a ofrecerse.',
    not_done: 'Cambio cerrado. Tu lista no cambió.',
    confirm: 'Tu lista del Ocre ya está al día.',
    undo: 'Se deshizo en tu lista del Ocre.',
    copied: (name: string) => `Copiado: ${name}`,
    notCopied: (name: string) => `No se pudo copiar. Escríbelo en el juego: ${name}`,
  },
} as const

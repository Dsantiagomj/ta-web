// Los textos del aviso de los intercambios de almas (DESIGN.md, Soul trades), aparte: se bajan solo
// cuando hay uno, o con los avisos en vivo.
export const tradeNoticeStrings = {
  label: 'Aviso de los intercambios',
  /** Qué hizo la otra persona, y qué toca ahora. */
  kinds: {
    offer: [(name: string) => `${name} te ofrece un cambio`, 'Míralo y contesta.'],
    counter: [(name: string) => `${name} te hizo una contraoferta`, 'Mira qué cambió y contesta.'],
    accept: [(name: string) => `${name} aceptó tu oferta`, 'Queden para hacerlo en el juego.'],
    reject: [(name: string) => `${name} rechazó tu oferta`, 'Puedes hacerle otra cuando quieras.'],
    withdraw: [(name: string) => `${name} retiró su oferta`, 'Ya no hay nada que contestar.'],
    cancel: [(name: string) => `${name} canceló el cambio`, 'Tus cantidades no cambiaron.'],
    confirm: [
      (name: string) => `${name} confirmó el cambio`,
      'Confirma tú también cuando lo tengas.',
    ],
    undo: [
      (name: string) => `${name} deshizo su confirmación`,
      'Escríbanse para saber cómo quedó.',
    ],
    not_done: [
      (name: string) => `${name} dice que no lo hicieron`,
      'Háblenlo, o deshaz lo que se anotó en tu lista.',
    ],
    message: [(name: string) => `${name} te escribió`, ''],
  } satisfies Record<string, readonly [(name: string) => string, string]>,
  open: 'Abrir',
  later: 'Luego',
} as const

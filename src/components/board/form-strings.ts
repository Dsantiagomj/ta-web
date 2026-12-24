// Los textos del formulario de publicar: aparte de strings.ts porque se bajan con él, al ir a
// publicar.
export const formStrings = {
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
  already: 'Ya tienes un anuncio para esto.',
  alreadyHow: 'Puedes renovarlo o borrarlo desde ahí.',
  openIt: 'Abrir tu anuncio',
  errors: {
    blocked: 'No puedes publicar en el tablero.',
    limit: 'Has publicado muchos anuncios hoy. Prueba mañana.',
    failed: 'No se pudo publicar. Lo que escribiste sigue aquí: prueba otra vez.',
    unknown_target: 'Eso ya no está en la web. Elige otra cosa.',
  },
} as const

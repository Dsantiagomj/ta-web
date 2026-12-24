// Textos del botón de cuenta de la cabecera (DESIGN.md, Header account button).
export const accountStrings = {
  signIn: 'Entrar',
  /** El nombre accesible del botón de un miembro y de su menú: «Tu cuenta: Mariana». */
  label: (name: string) => `Tu cuenta: ${name}`,
  /** Bajo el nombre, el personaje principal y su servidor: «Kiwi · Draconiros». */
  character: (name: string, server: string | null) => (server ? `${name} · ${server}` : name),
  noCharacter: 'Aún sin personaje',
  createCharacter: 'Crea tu personaje',
  createCharacterHint: 'Tu progreso se guarda con él.',
  myAccount: 'Mi cuenta',
  signOut: 'Cerrar sesión',
  /** El tablero de anuncios (C1) y su punto. */
  board: { row: 'Tablero', unread: 'Respuestas nuevas', label: 'Tienes respuestas nuevas' },
  /** Los intercambios de almas (C2) y su punto: algo sin leer, o una oferta por contestar. */
  trades: {
    row: 'Intercambio de almas',
    unread: 'Hay algo nuevo',
    label: 'Hay algo nuevo en tus intercambios',
  },
  /** La fila del plan en el menú (DESIGN.md, Header account button). */
  plan: {
    free: 'Cuenta gratis',
    premium: 'Cuenta Premium',
    offer: 'Ver Premium',
    /** El nombre accesible de la fila gratis, para que no se lea «Cuenta gratisVer Premium». */
    freeLabel: 'Cuenta gratis. Ver Premium',
  },
  /** Si el menú no pudo bajar (sin red). */
  menuFailed: 'No pudimos abrir tu menú. Revisa tu conexión e inténtalo otra vez.',
  signOutFailed: 'No pudimos guardar tu progreso. Revisa tu conexión e inténtalo otra vez.',
  /** La línea de aceptación del registro (DESIGN.md, Sign-up form); los trozos enlazados van aparte. */
  consent: {
    before: 'Tengo al menos 14 años y acepto ',
    terms: 'los términos',
    between: ' y ',
    privacy: 'la política de privacidad',
    after: '.',
  },
} as const

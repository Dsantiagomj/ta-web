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
  /** La fila del plan en el menú (DESIGN.md, Header account button). */
  plan: {
    free: 'Cuenta gratis',
    premium: 'Cuenta Premium',
    offer: 'Ver Premium',
    /** El nombre accesible de la fila gratis, para que no se lea «Cuenta gratisVer Premium». */
    freeLabel: 'Cuenta gratis. Ver Premium',
  },
  signOutFailed: 'No pudimos guardar tu progreso. Revisa tu conexión e inténtalo otra vez.',
  /** «Personaje activo» del menú y lo que dice al cambiar (PREM-1; DESIGN.md, Character switcher). */
  characters: {
    title: 'Personaje activo',
    locked: 'Sin Premium puedes ver este personaje, pero no editarlo ni guardar su progreso.',
    switched: (name: string) => `Ahora ves el progreso de ${name}.`,
    unsaved:
      'No pudimos guardar el progreso de este personaje. Revisa tu conexión e inténtalo otra vez.',
    failed: 'No pudimos cambiar de personaje. Inténtalo otra vez.',
    busy: 'Termina de importar tu progreso antes de cambiar de personaje.',
  },
  /** La línea de aceptación del registro (DESIGN.md, Sign-up form); los trozos enlazados van aparte. */
  consent: {
    before: 'Tengo al menos 14 años y acepto ',
    terms: 'los términos',
    between: ' y ',
    privacy: 'la política de privacidad',
    after: '.',
  },
} as const

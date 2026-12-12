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
  appearance: 'Apariencia',
  modeLegend: 'Modo',
  themeLegend: 'Tema',
  myAccount: 'Mi cuenta',
  signOut: 'Cerrar sesión',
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

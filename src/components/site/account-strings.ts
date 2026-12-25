// Textos del botón de cuenta de la cabecera (DESIGN.md, Header account button). Los carga
// AccountSlot en todas las páginas: los del menú abierto van en account-menu-strings.ts.
export const accountStrings = {
  signIn: 'Entrar',
  /** El nombre accesible del botón de un miembro y de su menú: «Tu cuenta: Mariana». */
  label: (name: string) => `Tu cuenta: ${name}`,
  /** Lo que el punto del avatar dice en el nombre del botón. */
  replied: 'Tienes respuestas nuevas',
  traded: 'Hay algo nuevo en tus intercambios',
  /** Si el menú no pudo bajar (sin red). */
  menuFailed: 'No pudimos abrir tu menú. Revisa tu conexión e inténtalo otra vez.',
  /** La línea de aceptación del registro (DESIGN.md, Sign-up form); los trozos enlazados van aparte. */
  consent: {
    before: 'Tengo al menos 14 años y acepto ',
    terms: 'los términos',
    between: ' y ',
    privacy: 'la política de privacidad',
    after: '.',
  },
} as const

// Textos del menú de la cuenta abierto (DESIGN.md, Header account button). Aparte de
// account-strings.ts, que baja en todas las páginas: estos bajan con el menú.
export const accountMenuStrings = {
  /** Bajo el nombre, el personaje principal y su servidor: «Kiwi · Draconiros». */
  character: (name: string, server: string | null) => (server ? `${name} · ${server}` : name),
  noCharacter: 'Aún sin personaje',
  createCharacter: 'Crea tu personaje',
  createCharacterHint: 'Tu progreso se guarda con él.',
  signOut: 'Cerrar sesión',
  /** Los grupos del menú y sus filas. */
  activity: 'Tu actividad',
  board: 'Tablero',
  /** Hay respuestas sin leer en el tablero. */
  replied: 'Te respondieron',
  trades: 'Intercambio de almas',
  /** Una oferta espera la respuesta de quien mira. */
  yourTurn: 'Te toca',
  /** Algo sin leer en los intercambios, sin nada que contestar. */
  news: 'Algo nuevo',
  tools: 'Tus herramientas',
  planner: 'Planificador',
  /** Junto al candado de lo que es de Premium. */
  premium: 'Premium',
  account: 'Mi cuenta',
  summary: 'Resumen y ajustes',
  /** La fila del plan en el menú (DESIGN.md, Header account button). */
  plan: {
    free: 'Cuenta gratis',
    premium: 'Cuenta Premium',
    offer: 'Ver Premium',
    /** El nombre accesible de la fila gratis, para que no se lea «Cuenta gratisVer Premium». */
    freeLabel: 'Cuenta gratis. Ver Premium',
  },
  signOutFailed: 'No pudimos guardar tu progreso. Revisa tu conexión e inténtalo otra vez.',
} as const

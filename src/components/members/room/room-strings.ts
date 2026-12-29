// Los textos de la sala de /cuenta.
export const roomStrings = {
  party: 'Con quién juegas',
  /** El nombre accesible de cada figura; la que está pulsada es con la que se juega. */
  play: (name: string, breed: string, server: string | null) =>
    `Jugar con ${name}, ${breed}${server ? ` de ${server}` : ''}`,
  playing: (name: string, server: string | null) =>
    `Juegas con ${name}${server ? ` · ${server}` : ''}`,
  letters: '¡Pío! Cartas para ti.',
  nobody: 'Todavía sin personaje',
  more: (rest: number) => `y ${rest} más`,
  unpicked: 'No se pudo cambiar de personaje. Recarga la página y prueba otra vez.',
} as const

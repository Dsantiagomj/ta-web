// Los textos que solo salen en la página de los intercambios (DESIGN.md, Soul trades): aparte de
// strings.ts, para que el panel no los baje.
export const tradesPageStrings = {
  title: 'Intercambio de almas',
  lead: 'Cambia los archimonstruos y jefes que te sobran por los que te faltan.',
  window: 'Intercambios',
  character: 'Personaje',
  unpicked: 'No se pudo cambiar de personaje. Recarga la página y prueba otra vez.',
  as: (name: string, server: string | null) =>
    server ? `Con ${name}, en ${server}` : `Con ${name}`,
  pick: 'Elige a alguien para armar un cambio.',
  pickMine: 'Elige un cambio para verlo y contestar.',
} as const

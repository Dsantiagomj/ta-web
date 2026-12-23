// Los textos que solo salen en la página del tablero (DESIGN.md, Notice board): aparte de strings.ts,
// para que el panel no los baje.
export const boardPageStrings = {
  title: 'Tablero',
  lead: 'Encuentra gente para una mazmorra, una misión o un paso. Escríbanse aquí aunque no jueguen a la misma hora.',
  window: 'Anuncios',
  all: 'Todos',
  server: { label: 'Servidor', any: 'Todos los servidores' },
  kind: {
    label: 'Qué buscan',
    any: 'Cualquier cosa',
    options: { dungeon: 'Mazmorras', quest: 'Misiones', step: 'Pasos' },
  },
  search: { label: 'Buscar mazmorra, misión o paso', placeholder: 'Mazmorra, misión o paso' },
  only: {
    step: (step: number, checklist: string, name: string) =>
      `Solo el paso ${step} de ${checklist}: ${name}`,
    guide: (name: string) => `Solo ${name}`,
    all: 'Ver todos',
  },
  /** La vuelta a la lista, donde el anuncio ocupa toda la pantalla. */
  back: { all: 'Todos los anuncios', place: 'Los anuncios', mine: 'Los míos' },
  pick: 'Elige un anuncio para leerlo y responder.',
  none: {
    filtered: (server: string) =>
      `Ningún anuncio con estos filtros${server ? ` en ${server}` : ''}.`,
    clear: 'Quitar filtros',
    nobody: (server: string) => `Nadie busca gente${server ? ` en ${server}` : ''}.`,
    premium: 'Publica el tuyo y te avisamos cuando alguien responda.',
    free: 'Vuelve más tarde: los anuncios cambian cada día.',
  },
  /** Para qué se publica, cuando no se viene de ningún paso. */
  target: {
    label: 'Para qué',
    placeholder: 'Busca una mazmorra, una misión o un paso',
    none: 'No hay nada con ese nombre.',
    failed: 'No se pudo buscar. Prueba otra vez.',
    results: 'Resultados',
    change: 'Elegir otra cosa',
  },
} as const

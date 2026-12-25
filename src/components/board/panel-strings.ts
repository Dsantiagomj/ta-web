// Los textos que solo dice el panel lateral del tablero, no su página.
export const panelStrings = {
  title: 'Buscar gente',
  /** Dónde se está: el paso de una checklist o la guía. */
  step: (step: number, name: string) => `Paso ${step} · ${name}`,
  server: (name: string | null) => (name ? `En ${name}` : 'En todos los servidores'),
  all: 'Ver todos los anuncios',
  /** Cómo se llama en la página del tablero la vuelta al sitio del panel. */
  backTo: {
    step: (step: number, checklist: string) => `Volver al paso ${step} de ${checklist}`,
    guide: (name: string) => `Volver a ${name}`,
  },
  here: { step: 'Este paso', guide: 'Esta misión' },
  none: {
    step: 'Todavía nadie busca gente para este paso.',
    guide: 'Todavía nadie busca gente para esta misión.',
    first: 'Publica el primer anuncio.',
  },
} as const

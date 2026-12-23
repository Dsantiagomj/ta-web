// Los textos del tablero de anuncios (DESIGN.md, Notice board). Un segundo idioma sería traducir
// este módulo y button-strings.ts.
export const boardStrings = {
  title: 'Buscar gente',
  close: 'Cerrar',
  tabs: {
    label: 'Qué anuncios ver',
    here: { step: 'Este paso', guide: 'Esta misión' },
    mine: 'Los míos',
    unread: 'Con respuestas nuevas',
  },
  /** Dónde se está: el paso de una checklist o la guía. */
  step: (step: number, name: string) => `Paso ${step} · ${name}`,
  stepOf: (checklist: string, step: number) => `${checklist}, paso ${step}`,
  server: (name: string | null) => (name ? `En ${name}` : 'En todos los servidores'),
  kinds: { dungeon: 'Mazmorra', quest: 'Misión', step: 'Paso' },
  level: (level: number) => `Niv. ${level}`,
  /** Quién busca, en corto: «Lin, Ocra 200». */
  author: (name: string, rest: string) => (rest ? `${name}, ${rest}` : name),
  mine: 'Tu anuncio',
  replied: 'Te respondieron',
  spots: {
    expired: 'Caducó',
    full: 'Completo',
    one: 'Falta 1',
    many: (n: number) => `Faltan ${n}`,
  },
  left: {
    hour: 'Caduca en menos de 1 hora',
    hours: (n: number) => `Caduca en ${n} h`,
    day: 'Caduca en 1 día',
    days: (n: number) => `Caduca en ${n} días`,
  },
  none: {
    step: 'Todavía nadie busca gente para este paso.',
    guide: 'Todavía nadie busca gente para esta misión.',
  },
  noneMine: {
    lead: 'Todavía no tienes conversaciones.',
    premium: 'Aquí quedan tus anuncios y los que respondas.',
    free: 'Aquí quedan los anuncios que respondas.',
  },
  loading: 'Cargando anuncios…',
  more: 'Ver más anuncios',
  loadingMore: 'Cargando…',
  failed: 'No se pudieron cargar los anuncios.',
  retry: 'Reintentar',
} as const

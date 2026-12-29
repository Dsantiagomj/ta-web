// Textos del menú y del buscador del panel (src/components/admin/panel-nav). Escritos para
// Torre, de tú y sin jerga. Un segundo idioma sería traducir este módulo.

export const navStrings = {
  /** El nombre del menú para quien usa un lector de pantalla. */
  menuLabel: 'Menú del panel',
  /** El panel de control, arriba del todo. */
  pending: 'Pendiente',
  sections: {
    write: 'Escribir',
    resources: 'Recursos',
    /** Lo que el menú no conoce: nada se pierde, aparece aquí. */
    other: 'Otros',
  },
  more: 'Más páginas',
  gameData: 'Datos del juego',
  gameDataNote: 'Vienen del juego. Solo corriges un nombre o un nivel.',
  settings: 'Ajustes',
  /** Todas las cuentas de miembros, con su Premium (ENT-2); solo la ven los administradores. */
  members: 'Cuentas de la web',
  devices: 'Cuentas por dispositivo',
  /** La cola de moderación de los comentarios (CMT-4); solo la ve quien modera. */
  comments: 'Comentarios',
  /** Para el lector de pantalla: cuántos comentarios esperan. */
  commentsPending: (count: number) => (count === 1 ? '1 pendiente' : `${count} pendientes`),
  guide: 'Guía del panel',
  /** El nombre con el que cada colección sale en el menú, si el de Payload es más largo. */
  labels: {
    'quest-guides': 'Guías de misiones',
    'achievement-pages': 'Logros',
    'achievement-groups': 'Metalogros',
    'dofus-guides': 'Guías de Dofus',
    checklists: 'Checklists',
    'class-pages': 'Clases',
    'dungeon-pages': 'Mazmorras',
    pages: 'Páginas sueltas',
    media: 'Imágenes',
    quests: 'Misiones',
    achievements: 'Logros del juego',
    items: 'Objetos',
    monsters: 'Monstruos',
    dungeons: 'Mazmorras del juego',
    npcs: 'PNJ',
    subareas: 'Subzonas',
    'achievement-categories': 'Categorías de logros',
    'almanax-days': 'Almanax',
  } as Record<string, string>,
} as const

const SEARCH_STATE = {
  published: 'Publicada',
  preparing: 'En preparación',
  draft: 'Borrador',
} as const

export const searchStrings = {
  button: 'Buscar en el panel',
  shortcut: 'Ctrl K',
  dialogLabel: 'Buscar en el panel',
  placeholder: 'Busca una guía, un logro, una misión…',
  loading: 'Buscando…',
  empty: 'Nada con ese nombre. Prueba con otra palabra.',
  error: 'No se pudo buscar. Prueba otra vez en un momento.',
  retry: 'Reintentar',
  close: 'Cerrar',
  hint: { move: 'elegir', open: 'abrir', close: 'cerrar' },
  /** Cuántos resultados hay, para quien usa un lector de pantalla. */
  count: (n: number) => (n === 1 ? '1 resultado' : `${n} resultados`),
  /** El título de cada grupo de resultados, en el orden en que salen. */
  groups: {
    'achievement-pages': 'Logros',
    'quest-guides': 'Guías de misiones',
    'achievement-groups': 'Metalogros',
    'dofus-guides': 'Guías de Dofus',
    checklists: 'Checklists',
    pages: 'Páginas',
    'class-pages': 'Clases',
    'dungeon-pages': 'Mazmorras',
    unguided: 'Misiones sin guía',
    create: 'Crear',
    go: 'Ir a',
  },
  state: SEARCH_STATE,
  /** Cómo se dice «este paso de este logro» en la segunda línea de una guía. */
  step: (achievement: string, step: number) => `${achievement}, paso ${step}`,
  /** Los atajos de «Crear»: una línea por colección de Torre. */
  create: {
    'quest-guides': 'Nueva guía de misión',
    'achievement-pages': 'Nueva página de logro',
    'achievement-groups': 'Nuevo metalogro',
    'dofus-guides': 'Nueva guía de Dofus',
    checklists: 'Nueva checklist',
    pages: 'Nueva página suelta',
    'class-pages': 'Nueva clase',
    'dungeon-pages': 'Nueva mazmorra',
  } as Record<string, string>,
  guideDetail: 'Cómo publicar, vías, alternativas…',
} as const

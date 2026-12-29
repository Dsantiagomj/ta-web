// Los textos de «Las aventuras de …», aparte de resumen-strings.ts: son los únicos que bajan al
// navegador. Aprobados con el prototipo cuenta-viva (2026-12-29).
export const adventuresStrings = {
  of: (name: string | null) => (name ? `Las aventuras de ${name}` : 'Tus aventuras'),
  where: (name: string | null) => (name ? `¿Por dónde empieza ${name}?` : '¿Por dónde empiezas?'),
  all: 'Ver las checklists',
  /** El porcentaje como en la página de la checklist: un decimal como mucho. */
  pct: (value: number) =>
    `${value.toLocaleString('es', { maximumFractionDigits: 1 })}\u00a0% hecho`,
  done: 'La terminaste.',
  start: 'Empezar',
  go: 'Seguir',
  goStep: (n: number) => `Seguir en el paso ${n}`,
  open: 'Abrir la checklist',
  reading: 'Buscando sus aventuras…',
  failed: 'No pudimos leer sus aventuras.',
  retry: 'Reintentar',
} as const

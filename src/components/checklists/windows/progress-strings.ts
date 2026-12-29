// Los textos del progreso en el índice /checklists, aparte de src/lib/checklists/strings.ts para
// que la isla no se lleve los del panel. Un segundo idioma sería traducir este módulo.

export const progressStrings = {
  /** El porcentaje como en la página de la checklist: un decimal como mucho. */
  pct: (value: number) => `${value.toLocaleString('es', { maximumFractionDigits: 1 })} %`,
  /** Por dónde vas, en la ventana abierta. */
  step: (n: number, label?: string) =>
    label ? `Vas por el paso ${n}: ${label}` : `Vas por el paso ${n}`,
  souls: (done: number, all: number) => `Tienes ${done} de ${all} almas`,
  finished: 'La terminaste.',
  goStep: (n: number) => `Seguir en el paso ${n}`,
  goSouls: 'Seguir con las almas',
  goAgain: 'Abrir la checklist',
} as const

// Los textos de lo que llevas de cada Dofus en su índice. Solo los usa su isla de Premium
// (index-progress.ts).

export const indexProgressStrings = {
  everyone: 'Todo el equipo',
  /** En la escena, con quién se juega: «Lin: 47 %». */
  scene: (who: string, percent: number) =>
    percent === 100 ? `${who} ya lo tiene` : `${who}: ${percent} %`,
  /** En una tarjeta. */
  percent: (percent: number) => (percent === 100 ? 'Completo' : `${percent} %`),
  label: (percent: number) =>
    percent === 100 ? 'Todas sus misiones hechas' : `${percent} % de sus misiones hechas`,
} as const

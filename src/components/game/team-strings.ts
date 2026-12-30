// Los textos de «Mi equipo» (PREM-9, DESIGN.md, Team): lo que tus otros personajes hicieron en
// las páginas que ya listan misiones. Los usa solo la isla (team-island.ts): un archivo solo de
// textos, para que la isla no arrastre nada más.

export const teamStrings = {
  /** El aviso de varios personajes. */
  everyoneElse: 'tus otros personajes',
  markAll: 'Marcar para todos',
  unmarkAll: 'Desmarcar a todos',
  /** El nombre accesible de un personaje en la guía o en el menú de una misión. */
  toggleLabel: (who: string, done: boolean) =>
    `${who}: ${done ? 'hecha. Desmarcar' : 'sin hacer. Marcar como hecha'}`,
  more: (n: number) => `+${n}`,
  /** El aviso de abajo, con «Deshacer». */
  toastDone: (quest: string, who: string) => `«${quest}» hecha para ${who}`,
  toastUndone: (quest: string, who: string) => `«${quest}» sin hacer para ${who}`,
  undo: 'Deshacer',
  /** Premium terminó a mitad de la visita: el servidor no deja marcar a ese personaje. */
  readOnly: (who: string) => `Sin Premium no puedes marcar con ${who}.`,
  failed: (who: string) => `No se pudo guardar el cambio de ${who}. Inténtalo otra vez.`,
}

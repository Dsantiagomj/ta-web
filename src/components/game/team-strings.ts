// Los textos de «Mi equipo» (PREM-9, DESIGN.md, Team): lo que tus otros personajes hicieron en
// las páginas que ya listan misiones. Los usa solo la isla (team-island.ts): un archivo solo de
// textos, para que la isla no arrastre nada más.

export const teamStrings = {
  /** La fila bajo «Hecha» en la guía de una misión, y el aviso de varios personajes. */
  others: 'Tus otros personajes',
  everyoneElse: 'tus otros personajes',
  you: '(tú)',
  markAll: 'Marcar para todos',
  unmarkAll: 'Desmarcar a todos',
  /** El nombre accesible de un personaje en una fila o en el menú de una fila. */
  toggleLabel: (who: string, done: boolean) =>
    `${who}: ${done ? 'hecha. Desmarcar' : 'sin hacer. Marcar como hecha'}`,
  /** Las caras al final de una fila: «2 de 3» o «Todos la hicieron». */
  stackCount: (done: number, total: number) =>
    done === total ? 'Todos la hicieron' : `${done} de ${total}`,
  stackLabel: (done: number, total: number) =>
    `Tus otros personajes: ${done} de ${total} la hicieron. Ver y marcar`,
  more: (n: number) => `+${n}`,
  popoverLabel: (quest: string) => `Tus otros personajes en «${quest}»`,
  /** Los personajes sobre una lista: cuántas misiones lleva cada uno. */
  chipLabel: (who: string, you: boolean, done: number, total: number) =>
    `${who}${you ? ' (tú)' : ''}: ${done} de ${total}`,
  filterLabel: 'Mostrar',
  filterAll: 'Todas',
  filterMissing: 'Falta alguien',
  filterEveryone: 'Todos la hicieron',
  emptyMissing: 'Todo el equipo hizo todas estas misiones.',
  emptyEveryone: 'Ninguna misión la hizo todo el equipo todavía.',
  /** El aviso de abajo, con «Deshacer». */
  toastDone: (quest: string, who: string) => `«${quest}» hecha para ${who}`,
  toastUndone: (quest: string, who: string) => `«${quest}» sin hacer para ${who}`,
  undo: 'Deshacer',
  /** Premium terminó a mitad de la visita: el servidor no deja marcar a ese personaje. */
  readOnly: (who: string) => `Sin Premium no puedes marcar con ${who}.`,
  failed: (who: string) => `No se pudo guardar el cambio de ${who}. Inténtalo otra vez.`,
}

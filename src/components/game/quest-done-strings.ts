// Los textos de «Misiones hechas en toda la web» (QUEST-1..3, DESIGN.md, Quest done control).
// Los usan el marcado del servidor y la isla de Premium (quest-done-island.ts): un archivo solo
// de textos, para que la isla no arrastre nada más.

export const questDoneStrings = {
  mark: 'Marcar como hecha',
  done: 'Hecha',
  markLabel: (name: string) => `Marcar «${name}» como hecha`,
  unmarkLabel: (name: string) => `Desmarcar «${name}»`,
  /** Bajo el botón del final de la guía, hecha o no. */
  everywhere: 'Sale hecha también en tus checklists, logros y guías de Dofus.',
  /** El final de la guía (propuesta D): la pregunta y, sin Premium, un solo mensaje. */
  endTitle: '¿Terminaste la misión?',
  endLock:
    'Con Premium la marcas como hecha aquí y sale hecha en tus checklists, logros y guías de Dofus. También guardarla sin conexión y las notas.',
  /** Junto al título, con la misión hecha: «Hecha · Lin» (sin personaje, solo «Hecha»). */
  tag: (who: string | null) => (who ? `Hecha · ${who}` : 'Hecha'),
  /** La barra fija del móvil, solo Premium. */
  dockMark: 'Marcar hecha',
  dockToEnd: 'Ir al final',
  dockLabel: 'Marcar la misión como hecha',
  lockList: 'Con Premium, aquí ves cuáles ya hicieron tú y tus otros personajes.',
  toastDone: (name: string) => `«${name}» hecha`,
  toastUndone: (name: string) => `«${name}» sin hacer`,
  undo: 'Deshacer',
  unsaved: 'No se pudo guardar: el navegador no deja guardar el progreso.',
  /** La marca de un prerrequisito ya hecho. */
  rowDone: 'Hecha',
  /** «3 de 10 misiones hechas» sobre una lista. */
  summary: (n: number, total: number) => [String(n), ` de ${total} misiones hechas`] as const,
  percent: (n: number) => `${n} %`,
  /** La tarjeta de un Dofus con todas sus misiones hechas. */
  complete: 'Completo',
  cardLabel: (n: number) =>
    n === 100 ? 'Todas sus misiones hechas' : `${n} % de sus misiones hechas`,
}

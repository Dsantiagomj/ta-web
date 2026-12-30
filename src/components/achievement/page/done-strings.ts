// Los textos del botón y del equipo en la página de un logro (Premium). Los usan las islas que bajan
// en toda página con misiones (quest-done-island.ts y guide-who.ts): solo lo que usan ellas, porque
// también pesa en las guías. Lo demás está en progress-strings.ts.

const mission = (n: number) => `${n} ${n === 1 ? 'misión' : 'misiones'}`

export const achievementDoneStrings = {
  /** El botón que las marca todas. */
  mark: (quests: number) => (quests === 1 ? 'Marcar como completo' : 'Marcar todas sus misiones'),
  done: 'Logro completo',
  markLabel: (name: string) => `Marcar todas las misiones de «${name}»`,
  unmarkLabel: (name: string) => `Desmarcar las misiones de «${name}»`,
  /** Junto al título, con todas hechas. */
  tag: (who: string | null) => (who ? `Completo con ${who}` : 'Completo'),
  toastDone: (name: string, who?: string) => `«${name}» completo${who ? ` para ${who}` : ''}`,
  toastUndone: (name: string, who?: string) =>
    `«${name}» vuelve a como estaba${who ? ` para ${who}` : ''}`,
} as const

/** Lo que cambia en «¿Con quién juegas?» (guide-who-strings.ts) cuando es un logro. */
export const achievementWhoStrings = {
  done: 'logro completo',
  /** Cuánto lleva: «3 de 40 misiones». */
  progress: (done: number, total: number) => `${done} de ${mission(total)}`,
  /** Lo mismo, junto a su nombre en la fila del equipo. */
  pill: (done: number, total: number) => `${done} de ${total}`,
  allDone: 'Todos lo tienen',
  doneTeam: 'Todo el equipo lo tiene',
  tagTeam: 'Lo tiene todo el equipo',
  undoEach: 'Para quitarlo, toca abajo a cada personaje.',
  markWith: (who: string) => `Marcar todas con ${who}`,
  doneWith: (who: string) => `Completo con ${who}`,
  count: (done: number, total: number) =>
    done === total
      ? 'todos lo tienen'
      : done === 0
        ? 'nadie lo tiene'
        : `${done} de ${total} lo ${done === 1 ? 'tiene' : 'tienen'}`,
  tileLabel: (who: string, done: boolean) => `${who}, ${done ? 'completo' : 'sin completar'}`,
}

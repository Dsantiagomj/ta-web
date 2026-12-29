// Los textos de «¿Con quién juegas?» (DESIGN.md, Who you play with). Solo los usa su isla.

const list = new Intl.ListFormat('es')

export const guideWhoStrings = {
  title: '¿Con quién juegas?',
  change: 'Cambiar de personaje',
  everyone: 'Todos',
  team: 'todo el equipo',

  // ---------- junto a los botones de la cabecera ----------
  playing: (who: string) => `Juegas con ${who}`,
  allDone: 'Todos la hicieron',
  missing: (names: string[]) =>
    names.length === 1 ? `Falta ${names[0]}` : `Faltan ${names.length}`,
  done: 'hecha',
  undone: 'sin hacer',
  /** El nombre completo del botón: con quién, dónde, cómo va y qué hace. */
  openLabel: (who: string, server: string | null, state: string) =>
    `${[`Juegas con ${who}`, server, state].filter(Boolean).join(', ')}. Cambiar`,

  // ---------- el botón de «hecha», con todo el equipo ----------
  markTeam: 'Marcar para todo el equipo',
  markMissing: (names: string[], many: boolean) =>
    names.length === 1
      ? `Marcar para ${names[0]}`
      : many
        ? `Marcar para los ${names.length} que faltan`
        : 'Marcar para los que faltan',
  doneTeam: 'Hecha por todo el equipo',
  tagTeam: 'Hecha por todo el equipo',
  labelTeam: (text: string, quest: string) => `${text}: «${quest}»`,
  /** Ya estaba hecha al llegar: el botón no borra a quien la tenía. */
  undoEach: 'Para quitarla, toca abajo a cada personaje.',
  markWith: (who: string) => `Marcar como hecha con ${who}`,
  doneWith: (who: string) => `Hecha con ${who}`,

  // ---------- la fila del final ----------
  others: (server: string | null) =>
    server ? `Tus otros personajes en ${server}` : 'Tus otros personajes',
  yourTeam: (server: string) => `Tu equipo en ${server}`,
  count: (done: number, total: number) =>
    done === total
      ? 'todos la hicieron'
      : done === 0
        ? 'sin hacer'
        : `${done} de ${total} la ${done === 1 ? 'hizo' : 'hicieron'}`,
  showAll: (total: number) => `Ver los ${total}`,
  showLess: 'Ver menos',

  // ---------- el selector ----------
  noServer: 'Sin servidor',
  recent: 'Últimos con los que jugaste',
  tileLabel: (who: string, done: boolean) => `${who}, ${done ? 'hecha' : 'sin hacer'}`,
  teamLabel: (server: string) => `Todo el equipo de ${server}`,
  found: (n: number) => (n === 1 ? '1 personaje' : `${n} personajes`),
  unpicked: 'No pudimos cambiar de personaje. Recarga la página e inténtalo otra vez.',

  /** Para quién quedó hecha, en el aviso: «Lin y Kairo», «todo el equipo», «12 personajes». */
  who: (names: string[], total: number) =>
    names.length === total && total > 1
      ? 'todo el equipo'
      : names.length > 3
        ? `${names.length} personajes`
        : list.format(names),
}

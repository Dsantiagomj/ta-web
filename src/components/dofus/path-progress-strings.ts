// Los textos de lo que lleva cada personaje en la guía de un Dofus. Solo los usa su isla de Premium
// (path-progress.ts), y las palabras son las de «¿Con quién juegas?» (guide-who-strings.ts).

const list = new Intl.ListFormat('es')

export const pathProgressStrings = {
  everyone: 'Todo el equipo',
  /** Bajo el nombre: con un personaje, sus misiones; con el equipo, lo que lleva entre todos. */
  quests: (done: number, total: number) =>
    done === total ? 'Terminado' : total === 1 ? 'Sin empezar' : `${done} de ${total} misiones`,
  team: (percent: number, mates: number) =>
    percent === 100 ? 'Terminado' : `${percent} % entre los ${mates}`,
  openLabel: (who: string, state: string) =>
    `${[`Juegas con ${who}`, state].filter(Boolean).join(', ')}. Cambiar de personaje`,
  label: (who: string, state: string) => `Juegas con ${who}, ${state}`,

  // ---------- una misión ----------
  mark: (quest: string) => `Marcar «${quest}» como hecha`,
  /** A cuántos del equipo les falta la dice el propio botón. */
  markTeam: (quest: string, done: number, total: number) =>
    `Marcar «${quest}» como hecha para todo el equipo. La hicieron ${done} de ${total}`,
  here: (names: string[]) => (names.length === 1 ? 'Aquí va' : 'Aquí van'),
  names: (names: string[]) => list.format(names),

  // ---------- una parada ----------
  stop: (done: number, total: number) =>
    done === total ? 'Terminado' : `${done} de ${total} ${total === 1 ? 'hecha' : 'hechas'}`,

  // ---------- por dónde seguir ----------
  next: (quest: string) => `Seguir: ${quest}`,
  again: 'Repasar desde el principio',

  // ---------- el selector ----------
  tile: (done: number, total: number) => (done === total ? 'listo' : `${done} de ${total}`),
  tileTeam: (percent: number) => (percent === 100 ? 'listos' : `${percent} %`),
  serverDone: (done: number, total: number) =>
    done === total
      ? 'todos lo terminaron'
      : done === 0
        ? ''
        : `${done} de ${total} lo ${done === 1 ? 'terminó' : 'terminaron'}`,
} as const

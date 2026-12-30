// Los textos de lo que completó cada personaje en los logros. Van en el JavaScript que solo se baja
// con Premium (metalogros-progress.ts), así que este módulo no importa nada.

const logros = (n: number) => (n === 1 ? '1 logro completo' : `${n} logros completos`)

export const achievementProgressStrings = {
  // ---------- el botón «Juegas con …» ----------
  playing: (who: string) => `Juegas con ${who}`,
  playingTeam: 'Juegas con todo el equipo',
  /** Debajo: el servidor y lo que lleva en toda la web, sin una zona abierta. */
  total: (server: string | null, done: number, team: boolean) =>
    [server, done > 0 && `${logros(done)}${team ? ' por todos' : ''}`].filter(Boolean).join(', '),
  openLabel: (who: string, state: string) => `${[who, state].filter(Boolean).join(', ')}. Cambiar`,
  /** En el selector, con una zona abierta: quién la tiene completa. */
  tileLabel: (who: string, done: boolean) => (done ? `${who}, completa` : who),
  tileCount: (done: number, total: number) =>
    done === 0
      ? `${total} personajes`
      : done === total
        ? 'todos la completaron'
        : `${done} de ${total} la ${done === 1 ? 'completó' : 'completaron'}`,

  // ---------- la zona abierta ----------
  /** «Lin lleva 3 de 14»; sin personajes todavía, «Llevas 3 de 14». */
  zone: (who: string | null, done: number, total: number) =>
    done === total
      ? `${who ? `${who} la completó` : 'Zona completa'}`
      : done === 0
        ? `${who ? `${who} no ha empezado` : 'Sin empezar'}`
        : `${who ? `${who} lleva` : 'Llevas'} ${done} de ${total}`,
  zoneTeam: (done: number, total: number) =>
    done === total
      ? 'Todos la completaron'
      : done === 0
        ? 'Ninguno completo por todos'
        : `${done} de ${total} completos por todos`,
  /** Alineamiento: lo que lleva de la ciudad elegida. */
  city: (who: string | null, done: number, total: number) =>
    done === 0
      ? `${who ? `${who} no ha empezado` : 'Sin empezar'}`
      : done === total
        ? `${who ? `${who} hizo` : 'Hiciste'} todas sus misiones`
        : `${who ? `${who} lleva` : 'Llevas'} ${done} de ${total} misiones`,
  cityTeam: (done: number, total: number) =>
    done === 0
      ? 'Ninguna misión hecha por todos'
      : done === total
        ? 'Todos hicieron todas sus misiones'
        : `${done} de ${total} misiones hechas por todos`,
  /** Lo que falta de un rango en su ciudad. */
  cityLeft: (left: number, total: number) =>
    left === 1 ? `Te falta 1 de ${total} misiones` : `Te faltan ${left} de ${total} misiones`,
  cityDone: 'Completo',
  /** La misión de clase: de quién es la que ya está elegida. */
  classOf: (who: string) => `Esta es la de ${who}.`,
  /** En la lista de zonas, junto a cuántos logros tiene. */
  zoneRow: (done: number, total: number) =>
    done === total ? 'Completa' : `${done} de ${total} completos`,

  /** La misma línea con lo hecho escondido. */
  zoneLeft: (left: number, total: number) =>
    `${left === 1 ? 'Falta 1' : `Faltan ${left}`} de ${total} logros`,

  // ---------- «Ocultar los hechos» ----------
  hideDone: 'Ocultar los hechos',
  /** No queda ninguno a la vista en la zona abierta. */
  allHidden: 'Todo lo de aquí está hecho.',
  /** Tampoco entre los que deja el nivel o el buscador. */
  hiddenHere: 'Los que salen con ese filtro ya están hechos.',

  // ---------- un logro ----------
  /** El aviso del que pide algo más que misiones: con todas hechas no se sabe si está completo. */
  toastDone: (name: string, who?: string) =>
    `Misiones de «${name}» hechas${who ? ` para ${who}` : ''}`,
  quests: (done: number, total: number) =>
    `${done} de ${total} ${total === 1 ? 'misión hecha' : 'misiones hechas'}`,
  /** Con todo el equipo: a quién le falta, si alguno ya lo completó. */
  missing: (names: string[]) =>
    names.length === 1 ? `Falta ${names[0]}` : `Faltan ${names.length} personajes`,

  /** Por qué no cuentan los logros de la zona que no cuentan. */
  others:
    'Los demás no cuentan: piden algo más que misiones, como un nivel, un objeto u otro logro.',
  othersOrPreparing: 'Los demás no cuentan: piden algo más que misiones o están en preparación.',
  preparing: 'Los que están en preparación no cuentan todavía.',
  none: 'Aquí no se pueden contar: piden algo más que misiones, como un nivel o un objeto.',
  noneOrPreparing: 'Aquí no se pueden contar: piden algo más que misiones o están en preparación.',
} as const

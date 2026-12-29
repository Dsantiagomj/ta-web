// Lo que escriben el servidor y la isla del mapa del equipo, aparte de src/lib/checklists/strings.ts
// para que la isla no se lleve los textos del panel. Un segundo idioma sería traducir este módulo.
import { progressStrings } from '../windows/progress-strings'

export const teamText = {
  pct: progressStrings.pct,
  /** Bajo la figura del mapa, después de su nombre. */
  at: (n: number) => `paso ${n}`,
  /** En la lista. */
  step: (n: number, name: string) => `Paso ${n}: ${name}`,
  notStarted: 'Sin empezar',
  finished: 'La terminó',
  /** Todos los pasos marcados y algo pendiente dentro de uno. */
  almost: 'Le queda algo por marcar',
  last: (name: string) => `${name}, la última que marcaste.`,
  most: (name: string) => `${name}, donde van más personajes.`,
  rest: (count: number) =>
    count === 1 ? 'Y un personaje más, en tu cuenta' : `Y ${count} personajes más, en tu cuenta`,
  /** En una ventana, cuántas caras no caben y quién es cada una. */
  more: (count: number) => `+${count}`,
  head: (name: string, pct: string) => `${name}, ${pct}`,
} as const

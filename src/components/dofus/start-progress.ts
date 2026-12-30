import { whenFound } from '@/lib/site/when-found'

/** Lo que llevas hecho, en cada página de los Dofus: cada isla, con sus estilos, solo baja en la suya. */
const ISLANDS: [selector: string, start: () => Promise<unknown>][] = [
  // La guía de un Dofus: lo que lleva cada personaje.
  ['.dwho', () => import('./path-progress').then((m) => m.startPathProgress())],
  // El índice: cuánto llevas de cada uno.
  ['.dgal__cell[data-q]', () => import('./index-progress').then((m) => m.startIndexProgress())],
  // La barra de una misión de su camino: lo hecho.
  [
    '[data-dofus] .dbar--quest',
    () => import('./quest-way-progress').then((m) => m.startQuestWayProgress()),
  ],
]

export function startDofusProgress(): () => void {
  const stops = ISLANDS.map(([selector, start]) => whenFound(selector, () => void start()))
  return () => stops.forEach((stop) => stop())
}

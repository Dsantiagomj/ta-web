// Por dónde pasa un logro en el mapa del juego: los puntos que enseñan /metalogros y la página del
// logro (./achievement-map.ts). Código puro.
import { MAIN_WORLD, questSpots, type RouteQuest } from '@/lib/guides/route'
import { worldById, worldPoint } from '@/lib/guides/worlds'

export type MapStop = [x: number, y: number]

/** Lo que se deja libre junto al borde del papel, que solo tiene el mapa grande. */
const EDGE = 300

/**
 * Los sitios de unas misiones, cada uno una vez y en su orden. `elsewhere` son las subzonas (su ID
 * del juego) que están en otro mundo: su posición caería donde no es. Un interior cae en su puerta.
 */
export function mapStops(
  quests: readonly (RouteQuest | null | undefined)[],
  elsewhere: ReadonlySet<number>,
  worldId = MAIN_WORLD,
): MapStop[] {
  const world = worldById(worldId)!
  const edge = worldId === MAIN_WORLD ? EDGE : 0
  const stops = new Map<string, MapStop>()
  for (const { x, y, subAreaId } of quests.flatMap(questSpots)) {
    if (x == null || y == null || elsewhere.has(subAreaId ?? 0)) continue
    const at = worldPoint(world, { x, y })
    if (!at) continue
    const inside = (value: number, size: number) => value >= edge && value <= size - edge
    if (!inside(at.x, world.width) || !inside(at.y, world.height)) continue
    stops.set(`${x},${y}`, [Math.round(at.x), Math.round(at.y)])
  }
  return [...stops.values()]
}

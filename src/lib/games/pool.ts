// El catálogo de los juegos: los mapas y los monstruos que pueden salir, elegidos una vez de
// DofusDB por scripts/build-game-images.ts. Solo en el servidor: son las respuestas.
import mapRows from './map-pool.json'
import monsterRows from './monster-pool.json'
import type { Cell } from './rules'

export type GameMap = Cell & { id: number; subArea: string; area: string }
export type GameMonster = { gfxId: number; name: string; boss: boolean; subArea: string }

export const MAPS: GameMap[] = (mapRows as [number, number, number, string, string][]).map(
  ([id, x, y, subArea, area]) => ({ id, x, y, subArea, area }),
)

export const MONSTERS: GameMonster[] = (monsterRows as [number, string, 0 | 1, string][]).map(
  ([gfxId, name, boss, subArea]) => ({ gfxId, name, boss: boss === 1, subArea }),
)

/** Los nombres que se sugieren al escribir. */
export const monsterNames = () =>
  MONSTERS.map((monster) => monster.name).sort((a, b) => a.localeCompare(b, 'es'))

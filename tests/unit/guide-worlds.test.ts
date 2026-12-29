import { describe, expect, it } from 'vitest'

import {
  levelFor,
  tileFile,
  tileLevels,
  tilesIn,
  WORLD_IDS,
  worldById,
  worldPoint,
} from '@/lib/guides/worlds'

const main = worldById(1)!
const xelorium = worldById(15)!

describe('los mapas del mundo', () => {
  it('una posición cae en su sitio del dibujo; fuera de él, en ninguno', () => {
    // La [4,-19] de Astrub: el centro de su casilla.
    expect(worldPoint(main, { x: 4, y: -19 })).toEqual({
      x: 6480 + 4.5 * 69.5,
      y: 4944 - 18.5 * 49.7,
    })
    expect(worldPoint(main, { x: 90, y: 0 })).toBeUndefined()
  })

  it('un mundo que la web no tiene dibujado no existe', () => {
    expect(worldById(9999)).toBeUndefined()
  })

  it('cada nivel mide la mitad que el anterior y el último cabe en pocas teselas', () => {
    expect(tileLevels(main)).toEqual([0.8, 0.4, 0.2, 0.1])
    for (const id of WORLD_IDS) {
      const world = worldById(id)!
      const last = tileLevels(world).at(-1)!
      expect(Math.max(world.width, world.height) * last).toBeLessThanOrEqual(1000)
    }
  })

  it('el nivel que se ve nítido a una escala; si se pide más, el mejor', () => {
    expect([0.05, 0.1, 0.3, 0.8, 2].map((scale) => levelFor(main, scale))).toEqual([3, 3, 1, 0, 0])
  })

  it('las teselas que tocan un trozo, sin pasarse del dibujo', () => {
    // Nivel 0 del mundo 1: cada tesela tapa 625 px del dibujo.
    const tiles = tilesIn(main, 0, { x: 600, y: 0, width: 100, height: 100 })
    expect(tiles.map((tile) => tile.file)).toEqual(['mundos/1/0/0-0.avif', 'mundos/1/0/1-0.avif'])
    const all = tilesIn(xelorium, 0, { x: -50, y: -50, width: 9000, height: 9000 })
    expect(all).toHaveLength(5 * 4)
    const last = all.at(-1)!
    expect([last.x + last.width, last.y + last.height]).toEqual([xelorium.width, xelorium.height])
  })

  it('el nivel de cerca va en AVIF y los demás en WebP', () => {
    expect([tileFile(15, 0, 2, 3), tileFile(15, 1, 0, 1)]).toEqual([
      'mundos/15/0/2-3.avif',
      'mundos/15/1/0-1.webp',
    ])
  })
})

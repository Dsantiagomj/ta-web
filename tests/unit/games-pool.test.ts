import { describe, expect, it } from 'vitest'

import { clampCell } from '@/lib/games/geometry'
import { gameImage } from '@/lib/games/images'
import { MAPS, MONSTERS, monsterNames } from '@/lib/games/pool'

describe('el catálogo de los juegos', () => {
  it('los mapas no se repiten, tienen zona y caben en el mapamundi', () => {
    expect(MAPS.length).toBeGreaterThan(200)
    expect(new Set(MAPS.map((map) => map.id)).size).toBe(MAPS.length)
    for (const map of MAPS) {
      expect(map.subArea, String(map.id)).toBeTruthy()
      expect(clampCell(map), String(map.id)).toEqual({ x: map.x, y: map.y })
    }
  })

  it('cada monstruo tiene un dibujo y un nombre que no comparte con otro', () => {
    expect(MONSTERS.length).toBeGreaterThan(800)
    expect(new Set(MONSTERS.map((monster) => monster.gfxId)).size).toBe(MONSTERS.length)
    expect(new Set(MONSTERS.map((monster) => monster.name)).size).toBe(MONSTERS.length)
    expect(MONSTERS.filter((monster) => monster.boss).length).toBeGreaterThan(80)
  })

  it('los nombres que se sugieren son los del catálogo, en orden', () => {
    const names = monsterNames()
    expect(names).toHaveLength(MONSTERS.length)
    expect(names).toEqual([...names].sort((a, b) => a.localeCompare(b, 'es')))
  })

  it('la dirección de una imagen no dice de qué mapa o monstruo es', () => {
    const [map] = MAPS
    expect(gameImage('mapa', map!.id)).toMatch(/^mapas\/[0-9a-f]{20}$/)
    expect(gameImage('mapa', map!.id)).not.toContain(String(map!.id))
    // Lo pixelado y el dibujo entero no comparten nombre: uno no lleva al otro.
    expect(gameImage('pixeles', 31)).not.toBe(gameImage('monstruo', 31))
    expect(gameImage('pixeles', 31).split('/')[1]).not.toBe(gameImage('monstruo', 31).split('/')[1])
  })
})

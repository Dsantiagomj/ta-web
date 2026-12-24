import { describe, expect, it } from 'vitest'

import { gameDay } from '@/lib/games/day'
import { challengeSeed, dealRounds } from '@/lib/games/deal'
import { cellAt, cellCenter, clampCell, WORLD } from '@/lib/games/geometry'
import { mapDistance, mapPoints, monsterPoints, pixelStep } from '@/lib/games/rules'

describe('los puntos de «Adivina el mapa»', () => {
  it('el mapa exacto vale 1000, baja con la distancia y sin marca es 0', () => {
    expect(mapPoints(0)).toBe(1000)
    expect(mapPoints(8)).toBe(695)
    expect(mapPoints(76)).toBe(32)
    expect(mapPoints(null)).toBe(0)
  })

  it('la distancia es en línea recta y en mapas enteros', () => {
    expect(mapDistance({ x: 4, y: 5 }, { x: 4, y: 5 })).toBe(0)
    expect(mapDistance({ x: 0, y: 0 }, { x: 3, y: -4 })).toBe(5)
    expect(mapDistance({ x: 0, y: 0 }, { x: 1, y: 1 })).toBe(1)
  })
})

describe('los puntos de «Adivina el monstruo»', () => {
  it('bajan de 1000 a 200 en 30 segundos, de diez en diez', () => {
    expect(monsterPoints(0, 0)).toBe(1000)
    expect(monsterPoints(15, 0)).toBe(600)
    expect(monsterPoints(30, 0)).toBe(200)
    expect(monsterPoints(2.8, 0)).toBe(930)
  })

  it('cada fallo resta 50 y acertar nunca baja de 100', () => {
    expect(monsterPoints(15, 2)).toBe(500)
    expect(monsterPoints(30, 9)).toBe(100)
  })

  it('el dibujo pasa por los siete pasos y se queda en el último', () => {
    expect(pixelStep(0)).toBe(0)
    expect(pixelStep(4.3)).toBe(1)
    expect(pixelStep(29.9)).toBe(6)
    expect(pixelStep(30)).toBe(6)
  })
})

describe('las rondas', () => {
  it('son cinco distintas y dentro del catálogo', () => {
    const rounds = dealRounds(8)
    expect(new Set(rounds).size).toBe(5)
    expect(rounds.every((round) => Number.isInteger(round) && round >= 0 && round < 8)).toBe(true)
  })

  it('un catálogo que no llega a cinco falla, no se queda buscando', () => {
    expect(() => dealRounds(4)).toThrow('no da para 5 rondas')
  })

  it('las del reto son las mismas para el mismo día y juego, y otras si cambia uno', () => {
    const roundsOf = (...seed: Parameters<typeof challengeSeed>) =>
      dealRounds(290, challengeSeed(...seed))
    const daily = roundsOf('secreto', 'mapa', '2026-12-24')
    expect(roundsOf('secreto', 'mapa', '2026-12-24')).toEqual(daily)
    expect(roundsOf('secreto', 'mapa', '2026-12-25')).not.toEqual(daily)
    expect(roundsOf('secreto', 'monstruo', '2026-12-24')).not.toEqual(daily)
    // Sin el secreto del servidor no se puede calcular el de mañana.
    expect(roundsOf('otro', 'mapa', '2026-12-24')).not.toEqual(daily)
  })

  it('el día cambia a medianoche en Madrid, en invierno y en verano', () => {
    expect(gameDay(new Date('2026-12-24T22:59:59Z'))).toBe('2026-12-24')
    expect(gameDay(new Date('2026-12-24T23:00:00Z'))).toBe('2026-12-25')
    expect(gameDay(new Date('2026-07-01T22:00:00Z'))).toBe('2026-07-02')
  })
})

describe('las casillas del mapamundi', () => {
  it('el centro de una casilla cae en esa casilla, también en negativo', () => {
    for (const cell of [
      { x: 0, y: 0 },
      { x: 4, y: 5 },
      { x: -78, y: -41 },
      { x: 43, y: 71 },
    ]) {
      const { left, top } = cellCenter(cell)
      expect(cellAt(left, top)).toEqual(cell)
      expect(left).toBeLessThan(WORLD.width)
      expect(top).toBeLessThan(WORLD.height)
    }
  })

  it('una marca fuera del mapamundi se queda en el borde', () => {
    expect(clampCell({ x: -500, y: 500 })).toEqual({ x: WORLD.minX, y: WORLD.maxY })
  })
})

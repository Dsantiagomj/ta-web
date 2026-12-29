import { describe, expect, it } from 'vitest'

import { sway, throughPoints, trail } from '@/components/dofus/trail'

// El camino de /guias-dofus: de parada en parada y, en el escritorio, hasta el pie del huevo.

describe('trail', () => {
  it('pasa por el centro de cada parada, con una curva entre dos', () => {
    expect(
      trail([
        [10, 0],
        [30, 40],
        [10, 80],
      ]),
    ).toBe('M10 0C10 20 30 20 30 40C30 60 10 60 10 80')
  })

  it('con el huevo al lado, termina en su pie', () => {
    const path = trail([[500, 100]], { center: [200, 200], width: 100 })
    expect(path).toMatch(/^M500 100C/)
    expect(path.endsWith(' 214 238')).toBe(true)
  })

  it('un salto corta el trazo: el camino sigue al otro lado de un título', () => {
    expect(
      throughPoints([
        [10, 0],
        [10, 40],
        [10, 80, true],
        [10, 120],
      ]),
    ).toBe('M10 0C10 20 10 20 10 40M10 80C10 100 10 100 10 120')
  })

  it('sin paradas no hay camino', () => {
    expect(trail([])).toBe('')
  })

  it('las paradas van y vuelven cada seis', () => {
    expect([0, 1, 2, 3, 4, 5, 6].map(sway)).toEqual([0, 0.25, 0.75, 1, 0.75, 0.25, 0])
  })
})

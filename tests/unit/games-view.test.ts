import { describe, expect, it } from 'vitest'

import { cellCenter, WORLD } from '@/lib/games/geometry'
import {
  between,
  cellUnder,
  fitView,
  gridLines,
  MAX_SCALE,
  onScreen,
  pan,
  type Size,
  zoom,
} from '@/components/games/view'

const box: Size = { width: 600, height: 580 }

describe('la vista del mapamundi', () => {
  it('empieza entera y centrada', () => {
    const view = fitView(box)
    expect(view.scale).toBeCloseTo(600 / WORLD.width)
    expect(view.left).toBeCloseTo(0)
    expect(view.top).toBeCloseTo((580 - WORLD.height * view.scale) / 2)
  })

  it('acercar deja quieto el punto bajo el cursor', () => {
    const cell = { x: 4, y: -19 }
    const view = fitView(box)
    const at = onScreen(cell, view)
    const near = zoom(view, 4, at, box)
    expect(near.scale).toBeCloseTo(view.scale * 4)
    expect(onScreen(cell, near).left).toBeCloseTo(at.left)
    expect(onScreen(cell, near).top).toBeCloseTo(at.top)
    expect(cellUnder(at, near)).toEqual(cell)
  })

  it('ni se aleja más de lo que cabe ni se acerca más del tope', () => {
    const view = fitView(box)
    expect(zoom(view, 0.1, { left: 0, top: 0 }, box)).toEqual(view)
    expect(zoom(view, 1000, { left: 300, top: 290 }, box).scale).toBe(MAX_SCALE)
  })

  it('no se puede arrastrar fuera de la vista', () => {
    const near = zoom(fitView(box), 5, { left: 300, top: 290 }, box)
    const far = pan(near, { left: 9999, top: 9999 }, box)
    expect([far.left, far.top]).toEqual([0, 0])
    const other = pan(near, { left: -99999, top: -99999 }, box)
    expect(other.left).toBeCloseTo(box.width - WORLD.width * near.scale)
  })
})

describe('la cuadrícula', () => {
  it('de lejos solo están las líneas de cada diez mapas', () => {
    const grid = gridLines(fitView(box), box)
    expect(grid.fine).toBe(0)
    expect(grid.lines(1)).toEqual({ x: [], y: [] })
    expect(grid.lines(10).x.length).toBeGreaterThan(10)
  })

  it('de cerca hay una línea en el borde de cada mapa', () => {
    const cell = { x: 4, y: -19 }
    const view = zoom(fitView(box), 8, onScreen(cell, fitView(box)), box)
    const grid = gridLines(view, box)
    expect(grid.fine).toBe(1)
    const { left, top } = onScreen(cell, view)
    const { x, y } = grid.lines(1)
    expect(x.filter((line) => line < left).at(-1)).toBeCloseTo(left - grid.cell.width / 2)
    expect(x.find((line) => line > left)).toBeCloseTo(left + grid.cell.width / 2)
    expect(y.find((line) => line > top)).toBeCloseTo(top + grid.cell.height / 2)
  })
})

describe('el resultado de una ronda', () => {
  it('la vista se ajusta para que se vean la marca y el mapa', () => {
    const [pin, real] = [
      { x: -78, y: -41 },
      { x: 4, y: 5 },
    ]
    const view = between(pin, real, box)
    for (const cell of [pin, real]) {
      const { left, top } = onScreen(cell, view)
      expect(left).toBeGreaterThan(20)
      expect(left).toBeLessThan(box.width - 20)
      expect(top).toBeGreaterThan(20)
      expect(top).toBeLessThan(box.height - 20)
    }
  })

  it('con la marca en el mapa exacto, se acerca a él', () => {
    const real = { x: 4, y: 5 }
    const view = between(real, real, box)
    expect(view.scale).toBeCloseTo(0.55)
    expect(onScreen(real, view).left).toBeCloseTo(300)
    expect(cellCenter(real).left * view.scale + view.left).toBeCloseTo(300)
  })
})

import { describe, expect, it } from 'vitest'

import type { RouteStop } from '@/lib/guides/route'
import { routeView } from '@/lib/guides/route-view'

const stop = (step: number, x: number, y: number, world = 1, place?: string): RouteStop => ({
  step,
  x,
  y,
  world,
  ...(place && { place }),
})
const ASTRUB = stop(0, 4, -19, 1, 'Ciudad de Astrub')
const PANDALA = stop(2, 20, -27, 1, 'Pueblo de Pandala')
const XELORIUM = stop(4, 2, 7, 15, 'Caminos del Ayer')
const BACK = stop(6, 4, -19, 1, 'Ciudad de Astrub')

describe('routeView', () => {
  it('sin dos sitios que se puedan dibujar no hay ruta', () => {
    expect(routeView(null)).toBeNull()
    expect(routeView([ASTRUB])).toBeNull()
    // Un mundo que la web no tiene, o una posición fuera del dibujo, no se pintan.
    expect(routeView([ASTRUB, stop(1, 1, 1, 9999)])).toBeNull()
    expect(routeView([ASTRUB, stop(1, 200, 0)])).toBeNull()
  })

  it('una cámara por visita a cada mundo, y un mapa entero por mundo, con los Doce primero', () => {
    const view = routeView([XELORIUM, ASTRUB, PANDALA, { ...XELORIUM, step: 5 }, BACK])!
    expect(view.cameras.map(({ world, first }) => [world.id, first])).toEqual([
      [15, true],
      [1, false],
      [15, false],
      [1, false],
    ])
    expect(view.maps.map(({ world, fill }) => [world.id, fill])).toEqual([
      [1, false],
      [15, true],
    ])
  })

  it('cada viaje va atado al paso que lleva a la parada, solo con movimiento y en pantalla ancha', () => {
    const { css, cameras } = routeView([ASTRUB, PANDALA, XELORIUM])!
    expect(css).toContain('#paso-3{view-timeline:--paso-3 block}')
    expect(css).toContain('timeline-scope:--paso-3,--paso-5')
    expect(css).toContain('animation-timeline:--paso-3;')
    // El portal al otro mundo se abre y se acerca con el mismo paso.
    expect(css).toContain('animation:route-portal linear forwards,ruta-1-llega linear forwards')
    const outside = css.replaceAll(/@supports.*?\}\}\}/g, '').replaceAll(/@keyframes.*?\}\}/g, '')
    expect(outside).not.toContain('animation')
    expect(
      css.match(
        /@supports \(animation-timeline:view\(\)\)\{@media \(min-width:80rem\) and \(prefers-reduced-motion:no-preference\)/g,
      ),
    ).toHaveLength(cameras.length)
  })

  it('en un viaje largo la cámara no se sale del hilo; entre vecinas va recta', () => {
    const { css, cameras } = routeView([ASTRUB, PANDALA, stop(3, 21, -27)])!
    const frames = (name: string) =>
      [...css.matchAll(/(\d+%|to)\{--route-x:([\d.]+);--route-y:([\d.]+)/g)]
        .filter(
          ({ index }) =>
            css.lastIndexOf('@keyframes', index) === css.indexOf(`@keyframes ${name}{`),
        )
        .map(([, at, x, y]) => [at, Number(x), Number(y)] as const)
    const trip = frames('ruta-0-0')
    expect(trip.map(([at]) => at)).toEqual(['25%', '50%', '75%', 'to'])
    // La mitad del viaje es la mitad de la curva que dibuja el hilo.
    const [mx, my, qx, qy, x, y] = cameras[0]!.thread.match(/[\d.]+/g)!.map(Number) as number[]
    expect(trip[1]![1]).toBeCloseTo((mx! + 2 * qx! + x!) / 4, -1)
    expect(trip[1]![2]).toBeCloseTo((my! + 2 * qy! + y!) / 4, -1)
    // Sale despacio: a un cuarto del tiempo no lleva ni una quinta parte del camino, y el tramo
    // andado del hilo va con ella.
    expect((trip[0]![1] - mx!) / (x! - mx!)).toBeLessThan(0.2)
    expect(css.match(/50%\{[^}]*--route-done:([\d.]+)/)?.[1]).toMatch(/^0\.4/)
    expect(frames('ruta-0-1').map(([at]) => at)).toEqual(['to'])
  })

  it('con prefijo, dos rutas en la misma página no comparten ningún id', () => {
    const view = routeView([ASTRUB, PANDALA], { prefix: 'a-' })!
    expect([view.id, view.cameras[0]!.id, view.stops[0]!.anchor]).toEqual([
      ...['a-ruta', 'a-ruta-0', 'a-paso-1'],
    ])
    expect(view.css).toContain('#a-ruta{timeline-scope:--a-paso-3}')
    expect(view.css).not.toMatch(/[ #]ruta/)
  })

  it('de cerca solo se piden las teselas de alrededor de las paradas', () => {
    const { cameras } = routeView([ASTRUB, PANDALA])!
    const near = cameras[0]!.near.map((tile) => tile.file)
    expect(new Set(near).size).toBe(near.length)
    expect(near.length).toBeLessThanOrEqual(12)
    expect(cameras[0]!.far.every((tile) => tile.file.endsWith('.webp'))).toBe(true)
  })

  it('dos paradas en el mismo punto son un solo pin', () => {
    const { cameras } = routeView([ASTRUB, PANDALA, BACK])!
    expect(cameras[0]!.pins.map((pin) => pin.anchor)).toEqual(['paso-1', 'paso-3'])
  })

  it('el mapa entero dice cada sitio una vez y nunca dos nombres encima', () => {
    const near = [ASTRUB, stop(1, 5, -19, 1, 'Un sitio pegado'), stop(3, 4, -18, 1, 'Otro pegado')]
    const [map] = routeView([...near, PANDALA, BACK])!.maps
    const names = map!.labels.map((label) => label.text)
    expect(names).toEqual(['Ciudad de Astrub', 'Un sitio pegado', 'Pueblo de Pandala'])
    expect(map!.labels.map((label) => label.above)).toEqual([false, true, false])
  })

  it('varios sitios en un mismo paso no son un viaje: un mapa quieto, sin hilo ni cámara', () => {
    const view = routeView([
      { ...ASTRUB, npc: 'Fallanster' },
      { ...PANDALA, step: 0 },
      { ...ASTRUB, step: 1 },
    ])!
    expect(view.still).toBe(true)
    expect(view.cameras).toEqual([])
    expect(view.css).toBe('')
    expect(view.maps).toHaveLength(1)
    expect(view.maps[0]!.thread).toBe('')
    expect(view.maps[0]!.points).toHaveLength(2)
    expect(view.maps[0]!.labels.map((label) => label.text)).toEqual([
      'Fallanster',
      'Pueblo de Pandala',
    ])
  })

  it('en un mapa quieto ningún nombre tapa un sitio', () => {
    // «Una investigación alambicada»: seis sitios casi en fila.
    const people: [string, number, number][] = [
      ['Regio Kardestino', -47, 44],
      ['Carla de Richtera', -45, 45],
      ['Otto Lidenbroca', -48, 44],
      ['Stok', -50, 45],
      ['Stak', -55, 43],
      ['Seb Hultura', -53, 40],
    ]
    const [map] = routeView(people.map(([npc, x, y]) => ({ ...stop(0, x, y), npc })))!.maps
    const { box, labels, points } = map!
    expect(labels.length).toBeGreaterThanOrEqual(4)
    for (const frame of [
      { width: 358, height: 192 },
      { width: 296, height: 528 },
    ]) {
      const scale = Math.max(box.width / frame.width, box.height / frame.height)
      for (const { text, at, side, above } of labels) {
        const width = text.length * 7.4 * scale
        const left = at.x - (side === 'end' ? width : side === 'start' ? 0 : width / 2)
        const top = at.y + (above ? -25 : 9) * scale
        const covered = points.filter(
          ({ x, y }) => x > left && x < left + width && y > top && y < top + 16 * scale,
        )
        expect(covered, text).toEqual([])
      }
    }
  })

  it('una parada por paso sigue siendo un viaje', () => {
    const view = routeView([{ ...ASTRUB, npc: 'Fallanster' }, PANDALA])!
    expect(view.still).toBe(false)
    expect(view.maps[0]!.thread).not.toBe('')
    expect(view.maps[0]!.labels[0]!.text).toBe('Ciudad de Astrub')
  })
})

import { describe, expect, it } from 'vitest'

import {
  achievementMap,
  FRAMES,
  frameView,
  MAP_EDGE,
  placeLabel,
  questSubArea,
  type MapQuest,
  type MapSubArea,
} from '@/lib/achievements/achievement-map'
import { mapStops } from '@/lib/achievements/map-stops'
import { worldById, worldPoint } from '@/lib/guides/worlds'

// El mapa de un logro: en qué mundo se enseña, quién está en cada sitio, por dónde va la ruta y
// que nadie tape a nadie. Las posiciones salen de donde el juego pone cada misión.

const image = (src: string, width = 100, height = 200) => ({ src, width, height })
const spot = (x: number, y: number, subAreaId = 1) => ({ x, y, subAreaId })
const at = (x: number, y: number, world = 1) => {
  const point = worldPoint(worldById(world)!, { x, y })!
  return [Math.round(point.x), Math.round(point.y)]
}

const areas = new Map<number, MapSubArea>([
  [1, { name: 'Puerto de Madrestam', worldId: 1, background: image('/puerto.webp') }],
  [2, { name: 'Camino a las estrellas', worldId: 2 }],
  [3, { name: 'Casa de Hupe', worldId: null }],
])

const mission = (
  title: string,
  start: ReturnType<typeof spot>[],
  goals: ReturnType<typeof spot>[] = [],
  rest: Partial<MapQuest> = {},
): MapQuest => ({
  title,
  quest: { startPositions: start, stages: [{ objectives: goals }] },
  ...rest,
})
const hupe = { name: 'Hupe Esse', image: image('/hupe.webp') }
const danathor = { name: 'Danathor', image: image('/danathor.webp') }

describe('achievementMap', () => {
  it('cada misión está donde te la dan, con quien te la da', () => {
    const map = achievementMap(
      [
        mission('Esto hace aguas', [spot(7, -19)], [spot(9, -17)], { giver: hupe }),
        mission('Seis pies bajo tierra', [spot(4, -19)], [], { giver: danathor }),
      ],
      areas,
    )!
    expect(map.world.id).toBe(1)
    expect(map.sole).toBe(false)
    expect(map.places).toEqual([at(7, -19), at(4, -19)])
    expect(map.stops[0]).toEqual([at(9, -17)])
    expect(map.pins.map(({ name, look, quests }) => ({ name, look, quests }))).toEqual([
      { name: 'Hupe Esse', look: 'npc', quests: [0] },
      { name: 'Danathor', look: 'npc', quests: [1] },
    ])
  })

  it('la ruta va de cada misión a la siguiente y no dibuja un tramo sin moverse', () => {
    const map = achievementMap(
      [
        mission('Una', [spot(7, -19)], [], { giver: hupe }),
        mission('Dos', [spot(7, -19)], [], { giver: hupe }),
        mission('Tres', [spot(4, -19)], [], { giver: danathor }),
      ],
      areas,
    )!
    expect(map.pins.map(({ quests }) => quests)).toEqual([[0, 1], [2]])
    expect(map.legs.map(({ quest }) => quest)).toEqual([2])
    expect(map.legs[0]!.d).toMatch(
      new RegExp(`^M${at(7, -19).join(' ')}Q.* ${at(4, -19).join(' ')}$`),
    )
  })

  it('cada vía sale de la última misión común', () => {
    const map = achievementMap(
      [
        mission('Común', [spot(0, 0)], [], { giver: hupe }),
        mission('Traidor', [spot(3, 0)], [], { giver: danathor, path: 0 }),
        mission('No traidor', [spot(0, 3)], [], { giver: danathor, path: 1 }),
      ],
      areas,
    )!
    const from = `M${at(0, 0).join(' ')}`
    expect(map.legs.map(({ d, path }) => [d.startsWith(from), path])).toEqual([
      [true, 0],
      [true, 1],
    ])
  })

  it('sin misiones comunes, cada vía tiene su encuadre y sus figuras', () => {
    const map = achievementMap(
      [
        mission('Bonta', [spot(-32, -57)], [], { giver: hupe, path: 0 }),
        mission('Brakmar', [spot(-26, 36)], [], { giver: danathor, path: 1 }),
        mission('Otra de Brakmar', [spot(-24, 36)], [], { giver: hupe, path: 1 }),
      ],
      areas,
    )!
    const middle = (a: number[], b: number[]) => a.map((n, i) => Math.round((n + b[i]!) / 2))
    expect(map.views!.map(({ center }) => center)).toEqual([
      at(-32, -57),
      middle(at(-26, 36), at(-24, 36)),
    ])
    expect(map.views![0]!.size).toEqual([0, 0])
    expect(map.pins.map(({ quests }) => quests)).toEqual([[0], [1], [2]])
    // Lo de cerca llega para las dos ciudades, no para lo que hay entre ellas.
    const seen = (point: number[]) =>
      map.near.some(
        ({ x, y, width, height }) =>
          point[0]! >= x && point[0]! <= x + width && point[1]! >= y && point[1]! <= y + height,
      )
    expect([at(-32, -57), at(-26, 36), at(-29, -10)].map(seen)).toEqual([true, true, false])
  })

  it('quien da misiones en dos vías sale una vez en cada una', () => {
    const map = achievementMap(
      [
        mission('Una', [spot(0, 0)], [], { giver: hupe, path: 0 }),
        mission('Otra', [spot(0, 0)], [], { giver: hupe, path: 1 }),
      ],
      areas,
    )!
    expect(map.pins.map(({ quests }) => quests)).toEqual([[0], [1]])
  })

  it('con misiones comunes, un solo encuadre para todo', () => {
    const map = achievementMap(
      [mission('Común', [spot(0, 0)]), mission('Una', [spot(3, 0)], [], { path: 0 })],
      areas,
    )!
    expect(map.views).toBeUndefined()
  })

  it('si todas las vías son de la misma persona, tampoco se separan', () => {
    const map = achievementMap(
      [
        mission('Una', [spot(0, 0)], [spot(5, 5)], { giver: hupe, path: 0 }),
        mission('Otra', [spot(0, 0)], [spot(8, 2)], { giver: hupe, path: 1 }),
      ],
      areas,
    )!
    expect(map.sole).toBe(true)
    expect(map.views).toBeUndefined()
  })

  it('si las da todas la misma persona, cada una está donde se hace, con su jefe', () => {
    const boss = { name: 'Kardorim', image: image('/kardorim.webp') }
    const map = achievementMap(
      [
        mission('Una', [spot(0, 0)], [spot(5, 5)], { giver: hupe, boss }),
        mission('Dos', [spot(0, 0)], [spot(8, 2)], { giver: hupe }),
      ],
      areas,
    )!
    expect(map.sole).toBe(true)
    expect(map.places).toEqual([at(5, 5), at(8, 2)])
    expect(map.pins.map(({ name, look, quests }) => [name, look, quests])).toEqual([
      ['Kardorim', 'boss', [0]],
      ['Dos', 'place', [1]],
      ['Hupe Esse', 'giver', []],
    ])
    // La ruta sale de esa persona hacia cada misión.
    expect(map.legs.every(({ d }) => d.startsWith(`M${at(0, 0).join(' ')}`))).toBe(true)
  })

  it('se enseña el mundo con más misiones; las de otro mundo no tienen sitio', () => {
    const map = achievementMap(
      [
        mission('Una', [spot(1, 1, 2)]),
        mission('Dos', [spot(2, 1, 2)]),
        mission('Tres', [spot(4, -19)]),
      ],
      areas,
    )!
    expect(map.world.name).toBe('Incarnam')
    expect(map.places).toEqual([at(1, 1, 2), at(2, 1, 2), null])
    expect(map.far.length).toBeGreaterThan(0)
  })

  it('en un empate, el Mundo de los Doce', () => {
    const map = achievementMap(
      [mission('Una', [spot(1, 1, 2)]), mission('Dos', [spot(4, 4)])],
      areas,
    )!
    expect(map.world.id).toBe(1)
    expect(map.far).toEqual([])
  })

  it('un interior cuenta como el Mundo de los Doce, salvo si la misión pasa en otro', () => {
    const inside = achievementMap([mission('Una', [spot(7, -19, 3)])], areas)!
    expect(inside.places).toEqual([at(7, -19)])
    const other = achievementMap(
      [mission('Una', [spot(4, 4)]), mission('Dos', [spot(3, 3, 3)], [spot(1, 1, 2)])],
      areas,
    )!
    expect(other.places[1]).toBeNull()
  })

  it('sin imagen de quien la da, el paisaje de su subzona; sin nada, un punto', () => {
    const scene = achievementMap(
      [mission('Una', [spot(4, 4)], [], { giver: { name: 'Nadie' } })],
      areas,
    )!
    expect(scene.pins[0]).toMatchObject({
      name: 'Nadie',
      look: 'place',
      image: { src: '/puerto.webp' },
    })
    const dot = achievementMap([mission('Una', [spot(1, 1, 2)])], areas)!
    expect(dot.pins[0]).toMatchObject({ name: 'Camino a las estrellas', look: 'dot' })
    expect(dot.pins[0]!.image).toBeUndefined()
  })

  it('una fila a elegir no está en ningún sitio, y sin ninguno no hay mapa', () => {
    const choice = { title: 'Una de las dos', quest: null }
    expect(achievementMap([choice, mission('Una', [spot(4, 4)])], areas)!.places[0]).toBeNull()
    expect(achievementMap([choice], areas)).toBeNull()
    expect(achievementMap([], areas)).toBeNull()
  })

  it('nadie tapa a nadie, aunque estén en posiciones vecinas', () => {
    const quests = [0, 1, 2, 3, 4].map((x) =>
      mission(`Misión ${x}`, [spot(x, 0)], [], {
        giver: { name: `Persona ${x}`, image: image(`/${x}.webp`) },
      }),
    )
    const map = achievementMap(quests, areas)!
    FRAMES.forEach((frame, index) => {
      const view = frameView(map, frame)
      const half = (frame.tall.npc * map.scale[index]!) / 4
      const feet = map.pins.map(({ at: [x, y], away }) => ({
        x: view.x + x * view.scale + away[index]![0],
        y: view.y + y * view.scale + away[index]![1],
      }))
      for (const { x, y } of feet) {
        expect(x - half).toBeGreaterThanOrEqual(0)
        expect(x + half).toBeLessThanOrEqual(frame.width)
        expect(y).toBeLessThanOrEqual(frame.height)
      }
      feet.forEach((a, i) => {
        for (const b of feet.slice(i + 1)) {
          const apart =
            Math.abs(a.x - b.x) >= half * 2 - 1 ||
            Math.abs(a.y - b.y) >= frame.tall.npc * map.scale[index]! - 1
          expect(apart).toBe(true)
        }
      })
    })
  })

  // Azul turquesa, el 2027-01-02: dos lejos uno del otro se cruzaban al meterlos en la ventana, y en
  // una mayor el nombre de uno caía sobre el del otro.
  it('tampoco en una ventana mayor que la pequeña de su tramo', () => {
    const quest = ([x, y]: [number, number], name: string, height: number) =>
      mission(name, [spot(x, y)], [], {
        giver: { name, image: image(`/${name}.webp`, 480, height) },
      })
    const map = achievementMap(
      [
        ...Array.from({ length: 6 }, () => quest([-6, -3], 'Meriana', 557)),
        quest([27, -30], 'Discípulo de Viti', 592),
        quest([-69, -88], 'Discípulo de Thomahon', 694),
        quest([-57, 12], 'Discípulo de Foluk', 647),
        quest([-6, -3], 'Meriana', 557),
      ],
      areas,
    )!
    expect(map.pins).toHaveLength(4)
    FRAMES.forEach((frame, index) => {
      if (!frame.names) return
      for (const [width, height] of [
        [frame.width, frame.height],
        [(frame.width + frame.widest) / 2, frame.tallest],
        [frame.widest, frame.height],
        [frame.width, frame.tallest],
      ] as const) {
        const view = frameView(map, { ...frame, width, height, left: width * 0.13 + 64 })
        const names = map.pins.map(({ name, at: [x, y], away }) => {
          const label = placeLabel(name)
          const top = view.y + y * view.scale + away[index]![1] + 29
          return {
            x: view.x + x * view.scale + away[index]![0],
            half: label.width / 2,
            top,
            bottom: top + label.lines * 15.5,
          }
        })
        names.forEach((a, i) => {
          for (const b of names.slice(i + 1)) {
            const apart =
              Math.abs(a.x - b.x) >= a.half + b.half || a.top >= b.bottom || b.top >= a.bottom
            expect(apart, `${width} × ${height}`).toBe(true)
          }
        })
      }
    })
  })

  it('cuatro o más seguidas del mismo sitio van en un tramo; menos, una a una', () => {
    const alone = [1, 2, 3].map((n) => mission(`Sola ${n}`, [spot(7, -19)], [], { giver: hupe }))
    const long = (path: number) =>
      [1, 2, 3, 4].map((n) =>
        mission(`Vía ${path} ${n}`, [spot(-10, 4)], [], { giver: danathor, path }),
      )
    const map = achievementMap([...alone, ...long(0), ...long(1)], areas)!
    expect(map.pins.map(({ runs }) => runs)).toEqual([
      [
        [0, 0],
        [1, 1],
        [2, 2],
      ],
      [
        [3, 6],
        [7, 10],
      ],
    ])
  })

  it('un nombre largo cuenta por su línea más larga, no por la media', () => {
    const one = placeLabel('Consejero Ys Vewybad')
    expect(one.lines).toBe(2)
    expect(one.width).toBeGreaterThan(placeLabel('Ys Vewybad').width - 1)
    expect(placeLabel('Castillo de Arena')).toMatchObject({ lines: 1 })
    expect(placeLabel('Castillo de Arena').width).toBeGreaterThan(120)
  })

  it('el encuadre no enseña el borde del papel ni deja hueco', () => {
    const map = achievementMap([mission('Una', [spot(-80, 40)])], areas)!
    for (const frame of FRAMES) {
      const { x, y, scale } = frameView(map, frame)
      expect(-x / scale).toBeGreaterThanOrEqual(MAP_EDGE - 1)
      expect(-y / scale).toBeGreaterThanOrEqual(MAP_EDGE - 1)
      expect((frame.width - x) / scale).toBeLessThanOrEqual(map.world.width - MAP_EDGE + 1)
      expect((frame.height - y) / scale).toBeLessThanOrEqual(map.world.height - MAP_EDGE + 1)
    }
  })

  it('las teselas de cerca van por lo que se ve, cada una una vez', () => {
    const { near } = achievementMap([mission('Una', [spot(4, -19)])], areas)!
    expect(near.length).toBeGreaterThan(0)
    expect(new Set(near.map(({ file }) => file)).size).toBe(near.length)
  })
})

describe('questSubArea', () => {
  it('la del primer sitio que la dice', () => {
    const { quest } = mission('Una', [spot(1, 1, 99)], [spot(1, 1, 2)])
    expect(questSubArea(quest, areas)?.name).toBe('Camino a las estrellas')
    expect(questSubArea(null, areas)).toBeUndefined()
  })
})

describe('mapStops en otro mundo', () => {
  it('su dibujo no tiene borde de papel: cuenta todo lo que cae dentro', () => {
    const quest = { startPositions: [spot(-4, -7, 2)] }
    expect(mapStops([quest], new Set(), 2)).toEqual([at(-4, -7, 2)])
  })
})

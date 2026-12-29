import { describe, expect, it } from 'vitest'

import type { GuideContent, GuideStep } from '@/lib/guides/page'
import {
  guideRoute,
  namesIn,
  positionsText,
  routeSteps,
  type RouteSubArea,
} from '@/lib/guides/route'

// La ruta de la misión (DESIGN.md, Quest route): una parada por paso con coordenadas, con quién
// te espera y en qué mapa del mundo está.

const paragraph = (text: string) => ({
  kind: 'richText' as const,
  key: text,
  content: {
    root: { type: 'root', children: [{ type: 'paragraph', children: [{ type: 'text', text }] }] },
  } as never,
})
const step = (text: string, coordinates?: { x: number; y: number }): GuideStep => ({
  key: text,
  ...(coordinates && { coordinates }),
  blocks: text ? [paragraph(text)] : [],
})
const content = (...steps: GuideStep[]): GuideContent => ({ intro: [], steps, outro: [] })

const image = (name: string) => ({ src: `/${name}.webp`, width: 1000, height: 1000 })
const subArea = (
  dofusId: number,
  name: string,
  worldId: number | null,
  positions: [number, number][],
): RouteSubArea => ({
  dofusId,
  name,
  worldId,
  positions: positionsText(positions.map(([x, y]) => ({ x, y }))),
})
const ASTRUB = subArea(95, 'Ciudad de Astrub', 1, [
  [4, -19],
  [5, -19],
  [2, 1],
])
const PANDALA = subArea(942, 'Pueblo de Pandala', 1, [
  [20, -27],
  [22, -27],
])
const XELORIUM = subArea(838, 'Caminos del Ayer', 15, [
  [2, 7],
  [2, 1],
])
const TEMPLO = subArea(300, 'Templo de Astrub', null, [])
const npc = (dofusId: number, name: string, render = true) => ({
  dofusId,
  name,
  ...(render && { image: image(name) }),
})
const FALLANSTER = npc(1, 'Fallanster')
const SURIVITNA = npc(2, 'Surivitna')
const CHONAYU = npc(3, 'Chonayu')

const route = (
  steps: GuideStep[],
  quest: Parameters<typeof guideRoute>[0]['quest'] = null,
  {
    npcs = [FALLANSTER, SURIVITNA, CHONAYU],
    subAreas = [ASTRUB, PANDALA, XELORIUM, TEMPLO],
  }: { npcs?: ReturnType<typeof npc>[]; subAreas?: RouteSubArea[] } = {},
) => guideRoute({ steps: routeSteps(content(...steps), quest), quest, npcs, subAreas })

const objective = (
  x: number,
  y: number,
  npcId: number | null,
  subAreaId: number | null = null,
) => ({
  x,
  y,
  npcId,
  subAreaId,
})

describe('routeSteps', () => {
  it('de cada paso, su posición: la del panel y, si no, la primera de su texto', () => {
    const steps = routeSteps(
      content(
        step('Habla con Fallanster [4,-19] y luego ve a [5,-19].'),
        step('Sin posición.'),
        step('Vuelve por [20,-27].', { x: 22, y: -27 }),
      ),
    )
    expect(steps.map(({ step: at, x, y }) => [at, x, y])).toEqual([
      [0, 4, -19],
      [2, 22, -27],
    ])
  })
})

describe('routeSteps, con varios sitios y una sola parada', () => {
  const at = (...steps: GuideStep[]) =>
    routeSteps(content(...steps)).map(({ step, x, y }) => [step, x, y])

  it('salen todos los que nombran los pasos, cada uno una vez por paso', () => {
    expect(
      at(
        step('Habla con Fallanster [4,-19]. Está en [5,-19], en [2,1] o en [5,-19].', {
          x: 4,
          y: -19,
        }),
        step('Vuelve a [4,-19].'),
      ),
    ).toEqual([
      [0, 4, -19],
      [0, 5, -19],
      [0, 2, 1],
      [1, 4, -19],
    ])
  })

  it('la posición del panel cuenta aunque el texto nombre otra', () => {
    expect(at(step('Toma el barco en [2,1].', { x: 4, y: -19 }))).toEqual([
      [0, 4, -19],
      [0, 2, 1],
    ])
  })
})

describe('namesIn', () => {
  it('lo que puede ser un nombre: desde cada mayúscula, hasta donde corta la puntuación', () => {
    const names = namesIn('Habla con Hupe Esse, el guarda. Ve a «Ídolo Santo» [4,-19].')
    expect(names.map(({ name }) => name)).toEqual([
      ...['Habla', 'Habla con', 'Habla con Hupe', 'Habla con Hupe Esse'],
      ...['Hupe', 'Hupe Esse', 'Esse'],
      ...['Ve', 'Ve a', 'Ve a «Ídolo', 'Ve a «Ídolo Santo'],
      ...['Ídolo', 'Ídolo Santo', 'Santo'],
    ])
    expect(names.find(({ name }) => name === 'Hupe Esse')).toMatchObject({ from: 10, to: 19 })
  })
})

describe('guideRoute', () => {
  it('una guía con una sola posición no tiene ruta', () => {
    expect(route([step('Ve a [4,-19].'), step('Vuelve a [4,-19].')])).toBeNull()
    expect(route([step('Sin posiciones.')])).toBeNull()
  })

  it('en cada parada está quien la misión pone ahí; en la primera, quien la da', () => {
    const stops = route([step('Empieza en [4,-19].'), step('Ve a [20,-27].')], {
      startPositions: [{ npcId: 1, x: 4, y: -19, subAreaId: 95 }],
      stages: [{ objectives: [objective(20, -27, 2, 942)] }],
    })
    expect(stops).toEqual([
      {
        step: 0,
        x: 4,
        y: -19,
        world: 1,
        place: 'Ciudad de Astrub',
        subAreaId: 95,
        npc: 'Fallanster',
        image: image('Fallanster'),
      },
      {
        step: 1,
        x: 20,
        y: -27,
        world: 1,
        place: 'Pueblo de Pandala',
        subAreaId: 942,
        npc: 'Surivitna',
        image: image('Surivitna'),
      },
    ])
  })

  it('con dos personajes en el mismo mapa, el que nombra el paso; si no nombra, el que toca', () => {
    const stages = [
      { objectives: [objective(20, -27, 2, 942)] },
      { objectives: [objective(20, -27, 3, 942)] },
    ]
    const names = (...texts: string[]) =>
      route(
        texts.map((text) => step(text)),
        { stages },
      )?.map((stop) => stop.npc)
    expect(names('Ve a [4,-19].', 'Habla con CHONAYÚ en [20,-27].')).toEqual([undefined, 'Chonayu'])
    expect(names('Ve a [20,-27].', 'Ve a [4,-19].', 'Vuelve a [20,-27].')).toEqual([
      'Surivitna',
      undefined,
      'Chonayu',
    ])
  })

  it('si la misión no pone a nadie ahí, está quien nombra el paso, el más cercano a la posición', () => {
    const who = (text: string, quest?: Parameters<typeof route>[1]) =>
      route([step('Ve a [22,-27].'), step(text)], quest)?.[1]?.npc
    expect(who('De parte de Fallanster, habla con Surivitna en [4,-19].')).toBe('Surivitna')
    expect(who('En [4,-19] está Chonayu; luego verás a Fallanster.')).toBe('Chonayu')
    expect(who('Habla con Surivitnala en [4,-19].')).toBeUndefined()
    // Al que nombra el paso le toca antes que al que la misión pone ahí sin que nadie lo diga.
    const quest = { stages: [{ objectives: [objective(4, -19, 1, 95)] }] }
    expect(who('Habla con Surivitna en [4,-19].', quest)).toBe('Surivitna')
    expect(who('Habla en [4,-19].', quest)).toBe('Fallanster')
  })

  it('si el paso manda hablar con otro, no está quien la misión pone ahí; mal escrito, sí', () => {
    const quest = { stages: [{ objectives: [objective(4, -19, 2, 95)] }] }
    const stop = (text: string) => route([step('Ve a [22,-27].'), step(text)], quest)?.[1]
    expect(stop('Habla con Bellus Sel en [4,-19].')).toMatchObject({ place: 'Ciudad de Astrub' })
    expect(stop('Habla con Bellus Sel en [4,-19].')).not.toHaveProperty('npc')
    expect(stop('Habla con la Suribitna en [4,-19].')).toMatchObject({ npc: 'Surivitna' })
    expect(stop('Vuelve a hablar con él en [4,-19].')).toMatchObject({ npc: 'Surivitna' })
  })

  it('con varios personajes del mismo nombre, el de la misión y, si no, uno con dibujo', () => {
    const guards = [npc(10, 'Guarda', false), npc(11, 'Guarda'), npc(12, 'Guarda del Rey')]
    const other = { ...npc(13, 'Guarda'), image: image('otro') }
    const at = (quest?: Parameters<typeof route>[1]) =>
      route([step('Ve a [22,-27].'), step('Habla con el Guarda en [4,-19].')], quest, {
        npcs: [...guards, other],
      })?.[1]?.image
    expect(at()).toEqual(image('Guarda'))
    expect(at({ stages: [{ objectives: [objective(9, 9, 13)] }] })).toEqual(image('otro'))
  })

  it('detrás de «de» no está quien te espera, un sitio es un sitio y «Una» no es nadie', () => {
    const npcs = [
      npc(20, 'Ross'),
      npc(21, 'Astrub'),
      npc(22, 'Ciudad de Astrub'),
      npc(23, 'Una'),
      CHONAYU,
    ]
    const who = (text: string) =>
      route([step('Ve a [22,-27].'), step(text)], null, { npcs })?.[1]?.npc
    expect(who('Ve al taller de Ross [4,-19] y habla con Chonayu.')).toBe('Chonayu')
    expect(who('Vete a la isla del Ross en [4,-19].')).toBeUndefined()
    expect(who('Una vez dentro, ve a [4,-19].')).toBeUndefined()
    expect(who('Ve a la Ciudad de Astrub [4,-19].')).toBeUndefined()
    expect(who('Habla con Ross en [4,-19].')).toBe('Ross')
  })

  it('un nombre dentro de otro más largo no cuenta', () => {
    const npcs = [npc(11, 'Guarda'), npc(12, 'Guarda del Rey')]
    const steps = [step('Ve a [22,-27].'), step('Habla con el Guarda del Rey en [4,-19].')]
    expect(route(steps, null, { npcs })?.[1]?.npc).toBe('Guarda del Rey')
  })

  it('una posición que la misión no trae dice el sitio con las posiciones de las subzonas', () => {
    const stops = route([step('Ve a [5,-19].'), step('Ve a [22,-27].')])
    expect(stops?.map(({ place, world, npc: who }) => [place, world, who])).toEqual([
      ['Ciudad de Astrub', 1, undefined],
      ['Pueblo de Pandala', 1, undefined],
    ])
  })

  it('una posición que está en varios mundos es la del mundo de la parada anterior; de entrada, los Doce', () => {
    const stages = [{ objectives: [objective(2, 7, null, 838)] }]
    const worlds = (...texts: string[]) =>
      route(
        texts.map((text) => step(text)),
        { stages },
      )?.map((stop) => stop.world)
    expect(worlds('Ve a [2,1].', 'Entra en [2,7].', 'Sigue a [2,1].', 'Sal a [4,-19].')).toEqual([
      1, 15, 15, 1,
    ])
  })

  it('si el paso dice en qué mundo está la posición, es ese; si en él no existe, no', () => {
    const worlds = (...texts: string[]) =>
      route(texts.map((text) => step(text)))?.map((stop) => stop.world)
    expect(worlds('Ve a [4,-19].', 'En la dimensión de Xelorium, en [2,1], habla con él.')).toEqual(
      [1, 15],
    )
    expect(worlds('Ve a [2,1].', 'Vuelve de Xelorium a [4,-19].')).toEqual([1, 1])
  })

  it('un interior no dice su mundo: lo da su posición, y el sitio sigue siendo el interior', () => {
    const stops = route([step('Entra en [4,-19].'), step('Ve a [22,-27].')], {
      stages: [{ objectives: [objective(4, -19, null, 300)] }],
    })
    expect(stops?.[0]).toMatchObject({ place: 'Templo de Astrub', world: 1 })
  })

  it('entre dos subzonas del mismo mapa, la que nombra la misión y, si no, la más grande', () => {
    const corner = subArea(7, 'Rincón', 1, [[4, -19]])
    const subAreas = [corner, ASTRUB, PANDALA]
    const steps = [step('Ve a [4,-19].'), step('Ve a [22,-27].')]
    expect(route(steps, null, { subAreas })?.[0]?.place).toBe('Ciudad de Astrub')
    const quest = { stages: [{ objectives: [objective(9, 9, null, 7)] }] }
    expect(route(steps, quest, { subAreas })?.[0]?.place).toBe('Rincón')
  })

  it('sin personaje dibujado, la parada enseña el paisaje de su subzona', () => {
    const background = image('pandala')
    const subAreas = [ASTRUB, { ...PANDALA, background }]
    const quest = { stages: [{ objectives: [objective(20, -27, 2, 942)] }] }
    const steps = [step('Ve a [4,-19].'), step('Ve a [20,-27].')]
    expect(route(steps, quest, { subAreas })?.[1]).not.toHaveProperty('scene')
    const flat = route(steps, quest, { subAreas, npcs: [npc(2, 'Surivitna', false)] })
    expect(flat?.[1]).toMatchObject({ npc: 'Surivitna', scene: background })
    expect(flat?.[1]).not.toHaveProperty('image')
  })

  it('dos pasos seguidos en el mismo sitio y con el mismo personaje son una parada', () => {
    const stops = route([step('Ve a [4,-19].'), step('Sigue en [4,-19].'), step('Ve a [5,-19].')])
    expect(stops?.map((stop) => stop.step)).toEqual([0, 2])
  })

  it('una posición que no está en ningún mapa conocido sigue en el mundo de antes, sin nombre', () => {
    const stops = route([step('Ve a [2,7].'), step('Ve a [90,90].')])
    expect(stops?.[1]).toEqual({ step: 1, x: 90, y: 90, world: 15 })
  })

  describe('con varios sitios en un paso', () => {
    const start = { startPositions: [{ npcId: 1, x: 4, y: -19, subAreaId: 95 }] }

    it('en cada sitio, quien nombra su frase, y no el de otra', () => {
      const stops = route(
        [
          step(
            'Habla con Fallanster [4,-19]. Si te tocó Chonayu, acusa a Surivitna [20,-27]. Hay un barco en [2,1].',
          ),
        ],
        start,
      )!
      expect(stops.map(({ x, y, npc }) => [x, y, npc])).toEqual([
        [4, -19, 'Fallanster'],
        [20, -27, 'Surivitna'],
        [2, 1, undefined],
      ])
    })

    it('si el texto no dice dónde empieza, lo dice la misión', () => {
      const stops = route(
        [step('Habla con Fallanster [,]. Hay 2 submarinos: en [5,-19] y en [20,-27].')],
        start,
      )!
      expect(stops.map(({ x, y, npc }) => [x, y, npc])).toEqual([
        [4, -19, 'Fallanster'],
        [5, -19, undefined],
        [20, -27, undefined],
      ])
    })

    it('una ruta de siempre no gana el sitio donde empieza', () => {
      const stops = route([step('Ve a [5,-19].'), step('Ve a [20,-27].')], start)!
      expect(stops.map(({ x, y }) => [x, y])).toEqual([
        [5, -19],
        [20, -27],
      ])
    })
  })
})

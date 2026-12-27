import { describe, expect, it } from 'vitest'

import {
  buildPlaces,
  findTargets,
  matchingTargets,
  parsePlace,
  placesOf,
  placeTargets,
  placeView,
  targetInfo,
  type PlacesSource,
} from '@/lib/board/places'

const STEP = '0d9f1c9e-6a53-4a3b-9d35-1f0a3c1b2d4e'
const OTHER_STEP = '7c1b2d4e-9d35-4a3b-8a53-0d9f1c9e1f0a'
const image = { src: '/nidas.webp', width: 64, height: 64 }

const nidas = { id: 1106, name: 'Rey Nidas', image }
const quest = (dofusId: number, name: string, levelMin: number | null = 200) => ({
  id: dofusId + 10_000,
  dofusId,
  name,
  levelMin,
})

const source = {
  dungeons: [
    { id: 1, dofusId: 76, name: 'Palacio del Rey Nidas', level: 200, bosses: [nidas] },
    { id: 2, dofusId: 77, name: 'Expedición del Rey Nidas', level: 200, bosses: [nidas] },
    { id: 3, dofusId: 87, name: 'Ojo de Vórtex', level: 190, bosses: [{ id: 5, name: 'Vórtex' }] },
  ],
  checklists: [
    {
      slug: 'checklist-nebuloso',
      name: 'Nebuloso',
      steps: [
        {
          stepId: STEP,
          segments: [{ kind: 'plain', text: 'Empieza el Logro "El rey y yo" en Astrub.' }],
          bosses: [{ id: 1106, name: 'Rey Nidas' }],
          quests: [
            { quest: quest(1500, 'El barbero de Anutropía', 180), kind: 'mandatory' },
            { quest: quest(1501, 'Una de tantas'), kind: 'mandatory', label: 'Cualquiera' },
            { quest: 77, kind: 'mandatory' },
          ],
        },
        {
          stepId: OTHER_STEP,
          segments: [{ kind: 'plain', text: 'Sube de nivel. Luego sigue.' }],
          bosses: [{ id: 99, name: 'Sin mazmorra' }],
        },
      ],
    },
  ],
  guides: [
    {
      slug: 'el-barbero-de-anutropia',
      title: 'El barbero de Anutropía',
      quest: quest(1500, 'El barbero de Anutropía', 180),
      summary: { needs: { notes: 'Mazmorra Vórtex\nMazmorra inventada\n3 Trigo', dungeons: [] } },
    },
    {
      slug: 'otra-guia',
      title: 'Otra guía',
      quest: null,
      summary: {
        needs: {
          notes: 'Mazmorra inventada',
          dungeons: [{ note: 'Mazmorra inventada', dungeon: 3 }],
        },
      },
    },
  ],
} as unknown as PlacesSource

const places = buildPlaces(source)

describe('para qué se puede buscar gente en cada sitio', () => {
  it('un paso da las mazmorras de sus jefes, sus misiones y el propio paso', () => {
    expect(placeTargets(places, { kind: 'step', ref: STEP })).toEqual([
      'dungeon:76',
      'dungeon:77',
      'quest:1500',
      `step:${STEP}`,
    ])
  })

  it('un jefe que no está en ninguna mazmorra no da ninguna', () => {
    expect(placeTargets(places, { kind: 'step', ref: OTHER_STEP })).toEqual([`step:${OTHER_STEP}`])
  })

  it('una guía da las mazmorras de sus notas y su misión; la elegida a mano gana', () => {
    expect(placeTargets(places, { kind: 'guide', ref: 'el-barbero-de-anutropia' })).toEqual([
      'dungeon:87',
      'quest:1500',
    ])
    expect(placeTargets(places, { kind: 'guide', ref: 'otra-guia' })).toEqual(['dungeon:87'])
  })

  it('un sitio que no existe no da nada, ni con el nombre de una propiedad de los objetos', () => {
    expect(placeTargets(places, { kind: 'guide', ref: 'constructor' })).toBeNull()
    expect(placeTargets(places, { kind: 'guide', ref: 'no-existe' })).toBeNull()
  })
})

describe('lo que se enseña de un sitio', () => {
  it('un paso con título propio sale por él, como en su checklist', () => {
    const [checklist] = source.checklists
    const [first, ...rest] = checklist.steps!
    const steps = [{ ...first, title: 'La sala del trono' }, ...rest]
    const titled = buildPlaces({ ...source, checklists: [{ ...checklist, steps }] })
    expect(titled.steps[STEP]?.name).toBe('La sala del trono')
  })

  it('un paso dice su checklist, su número y sus destinos, en su orden', () => {
    const view = placeView(places, { kind: 'step', ref: STEP })
    expect(view).toMatchObject({
      kind: 'step',
      checklist: 'Nebuloso',
      step: 1,
      name: 'El rey y yo',
      href: '/checklist-nebuloso#paso-1',
    })
    expect(view?.targets.map(({ kind, ref, name }) => [kind, ref, name])).toEqual([
      ['dungeon', '76', 'Palacio del Rey Nidas'],
      ['dungeon', '77', 'Expedición del Rey Nidas'],
      ['quest', '1500', 'El barbero de Anutropía'],
      ['step', STEP, 'El rey y yo'],
    ])
  })

  it('una guía dice su nombre, y un sitio que no existe no da nada', () => {
    expect(placeView(places, { kind: 'guide', ref: 'otra-guia' })).toMatchObject({
      kind: 'guide',
      name: 'Otra guía',
      href: '/otra-guia',
      targets: [{ kind: 'dungeon', ref: '87' }],
    })
    expect(placeView(places, { kind: 'guide', ref: 'constructor' })).toBeNull()
  })
})

describe('lo que se enseña de un destino', () => {
  it('la mazmorra lleva su nombre, su jefe con su imagen, su nivel y dónde la piden', () => {
    const info = targetInfo(places, ['dungeon:76', 'quest:1500', `step:${STEP}`])
    expect(info.get('dungeon:76')).toEqual({
      name: 'Palacio del Rey Nidas',
      boss: 'Rey Nidas',
      level: 200,
      image,
      places: [
        {
          kind: 'step',
          checklist: 'Nebuloso',
          step: 1,
          name: 'El rey y yo',
          href: '/checklist-nebuloso#paso-1',
        },
      ],
    })
    // Una misión enseña primero su guía.
    expect(info.get('quest:1500')?.places).toEqual([
      { kind: 'guide', name: 'El barbero de Anutropía', href: '/el-barbero-de-anutropia' },
      expect.objectContaining({ kind: 'step', step: 1 }),
    ])
    // El nivel de un paso es el más alto de sus misiones.
    expect(info.get(`step:${STEP}`)).toMatchObject({ name: 'El rey y yo', level: 180 })
  })

  it('un destino que ya no está no sale', () => {
    expect(targetInfo(places, ['quest:9', 'constructor']).size).toBe(0)
  })

  it('no enseña una lista sin fin de sitios', () => {
    const many = buildPlaces({
      ...source,
      guides: Array.from({ length: 20 }, (_, n) => ({
        ...source.guides[1]!,
        slug: `guia-${n}`,
      })),
    })
    expect(targetInfo(many, ['dungeon:87']).get('dungeon:87')?.places).toHaveLength(6)
  })
})

describe('buscar en el tablero', () => {
  const post = (kind: string, ref: string, name: string) => ({
    targetKind: kind,
    targetRef: ref,
    targetName: name,
  })
  const posts = [
    post('dungeon', '76', 'Palacio del Rey Nidas'),
    post('quest', '1500', 'El barbero de Anutropía'),
    post('step', 'ya-no-existe', 'Un paso borrado'),
  ]
  const find = (q: string) => matchingTargets(places, posts, q).map((one) => one.targetRef)

  it('por el destino, por su jefe y por los sitios que lo piden, sin acentos ni mayúsculas', () => {
    expect(find('NIDAS')).toEqual(['76'])
    expect(find('anutropia')).toEqual(['1500'])
    expect(find('nebuloso')).toEqual(['76', '1500'])
    expect(find('rey y yo')).toEqual(['76', '1500'])
  })

  it('un destino que ya no está se encuentra por el nombre que tenía', () => {
    expect(find('borrado')).toEqual(['ya-no-existe'])
  })
})

describe('buscar para qué publicar', () => {
  const find = (q: string, limit = 9) => findTargets(places, q, limit).map(({ name }) => name)

  it('primero lo que empieza así, luego lo que lo nombra, su jefe y los sitios que lo piden', () => {
    expect(find('ojo')).toEqual(['Ojo de Vórtex'])
    expect(find('REY')).toEqual([
      'El rey y yo',
      'Expedición del Rey Nidas',
      'Palacio del Rey Nidas',
      'El barbero de Anutropía',
    ])
    expect(find('barbero')).toEqual(['El barbero de Anutropía', 'Ojo de Vórtex'])
  })

  it('trae lo que hace falta para elegirlo y no más de los que se piden', () => {
    expect(findTargets(places, 'palacio', 9)).toMatchObject([
      { kind: 'dungeon', ref: '76', boss: 'Rey Nidas', places: [{ kind: 'step', step: 1 }] },
    ])
    expect(find('rey', 2)).toEqual(['El rey y yo', 'Expedición del Rey Nidas'])
    expect(find('no existe')).toEqual([])
  })
})

describe('parsePlace', () => {
  it('acepta un paso o una guía', () => {
    expect(parsePlace(`step:${STEP}`)).toEqual({ kind: 'step', ref: STEP })
    expect(parsePlace('guide:el-barbero')).toEqual({ kind: 'guide', ref: 'el-barbero' })
  })

  it.each([null, '', 'step:', 'step:9', 'guide:', 'guide:../x', 'guide:Una Guía', 'otro:x'])(
    'rechaza %j',
    (value) => expect(parsePlace(value)).toBeNull(),
  )
})

it('placesOf dice los destinos de los pasos de una checklist, por su stepId', () => {
  expect(Object.keys(placesOf(places, { checklist: 'checklist-nebuloso' }) ?? {})).toEqual([
    STEP,
    OTHER_STEP,
  ])
  expect(placesOf(places, { guide: 'otra-guia' })).toEqual({ 'otra-guia': ['dungeon:87'] })
  expect(placesOf(places, { checklist: 'constructor' })).toBeNull()
})

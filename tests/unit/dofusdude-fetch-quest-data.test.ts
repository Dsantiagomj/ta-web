import { describe, expect, it } from 'vitest'

import { mapQuest, indexLookups } from '@/lib/dofusdb/map-quest'
import { fetchDofusdudeData } from '@/lib/dofusdude/fetch-quest-data'
import { questObjective } from '@/lib/dofusdude/quest-objectives'

import { fixtureClient, releaseFixture } from '../fixtures/dofusdude/client'

const load = (rows = releaseFixture()) => fetchDofusdudeData(fixtureClient(rows), '3.8.4.9')

const data = await load()
const quest = (id: number) => data.quests.find((row) => row.id === id)!
const objectives = (id: number) => quest(id).steps!.flatMap((step) => step.objectives!)
const texts = (id: number) => objectives(id).map((objective) => objective.text?.es)

/** Lo que pide la misión, por ID de objeto, como sale en «Necesitarás». */
const needs = (id: number) => {
  const { items } = mapQuest(quest(id), indexLookups(data.npcs, data.mapPositions)).needs
  return Object.fromEntries(items.map(({ dofusId, quantity }) => [dofusId, quantity]))
}

describe('las misiones de dofusdude', () => {
  it('llevan su nombre, sus niveles, su criterio y sus etapas con recompensas', () => {
    expect(quest(1710)).toMatchObject({ name: { es: 'Rojo y negro' }, startCriterion: 'Qf=1709' })
    expect(quest(1710).steps).toHaveLength(1)
    const [reward] = quest(1710).steps![0]!.rewards!
    expect(reward).toMatchObject({
      experienceRatio: expect.any(Number),
      kamasScaleWithPlayerLevel: expect.any(Boolean),
      emotesReward: [],
    })
    expect(reward!.itemsReward!.every((pair) => pair.length === 2)).toBe(true)
  })

  it('dicen si se repiten: cada día o cada semana', async () => {
    const rows = releaseFixture()
    // 0, una sola vez; 3, las ofrendas del Almanax y -1, las demás: ninguna es diaria ni semanal.
    const types = [0, 1, 2, 3, -1]
    types.forEach((type, index) => (rows.quests[index]!.repeatType = type))
    const { quests } = await load(rows)
    expect(types.map((_, index) => mapQuest(quests[index]!, indexLookups([], [])).repeats)).toEqual(
      [null, 'daily', 'weekly', null, null],
    )
  })

  it('montan el texto de cada objetivo con sus marcas, en el orden del juego', () => {
    expect(texts(309)).toEqual([
      'Ve a ver a {npc,365}',
      'Ve a ver a {npc,766}',
      'Consigue las llaves en la Guarida de Sfinter Cell',
      'Entrégale a {npc,365}: 1 x {item,9971}',
      'Fabrica 1 {item,9977} y cierra la interfaz',
      'Enséñale a {npc,6401}: 1 x {item,9977}',
    ])
    expect(texts(706)).toEqual([
      'Vence a 1 x {monster,872} en un solo combate',
      'Descubre el mapa: Termina la segunda mazmorra de Nawidad',
    ])
    expect(texts(1660)).toEqual([
      'Vence a 1 x {monster,6249} en un solo combate con la alteración {alteration,238} activa',
      'Vence a 1 x {monster,1086} en un solo combate con la alteración {alteration,239} activa',
      'Vence a 1 x {monster,2848} en un solo combate con la alteración {alteration,240} activa',
      'Vuelve a ver a {npc,2980}',
    ])
  })

  it.each([
    [5, [469], 'Explora la zona {subarea,469}'],
    [12, [2351, 98, 3], 'Lleva 3 alma(s) de {monster,98} a {npc,2351}'],
    [14, [98, 5], 'Vence 5 x {monster,98}'],
    [16, [98, 2, 777, 0], 'Vence a 2 x {monster,98} en el mapa {map,777} en un solo combate'],
    [
      16,
      [98, 2, 777, 55],
      'Vence a 2 x {monster,98} en el mapa {map,777::La cripta} en un solo combate',
    ],
  ])('el tipo %i con %j dice «%s»', (typeId, values, expected) => {
    const parameters = Object.fromEntries(values.map((value, i) => [`parameter${i}`, value]))
    const row = { id: 1, className: 'X', typeId, parameters, mapId: 0, coords: { x: 0, y: 0 } }
    const text = (id: unknown) => (id === 55 ? { es: 'La cripta' } : null)
    expect(questObjective(row, text, new Map()).text).toEqual({ es: expected })
  })

  it('un objetivo sin mapa se queda sin él, aunque la tabla de mapas tenga una fila 0', () => {
    const [fight] = objectives(706)
    expect(fight).toMatchObject({ mapId: 0, map: null })
    expect(objectives(1710)[0]!.map).toMatchObject({
      posX: expect.any(Number),
      subAreaId: expect.any(Number),
    })
  })

  it('un tipo de objetivo que no existía se queda sin texto, no con uno inventado', async () => {
    const rows = releaseFixture()
    rows.quest_objectives.find((row) => row.id === 10669)!.typeId = 99
    const changed = await load(rows)
    const [objective] = changed.quests.find((row) => row.id === 1710)!.steps![0]!.objectives!
    expect(objective!.text).toBeNull()
  })
})

describe('lo que pide una misión', () => {
  it('fabricar pide los ingredientes de la receta', () => {
    expect(needs(1993)).toEqual({ 312: 5, 399: 1 })
  })

  it('entregar un objeto de misión con receta pide también sus ingredientes', () => {
    expect(needs(2176)).toEqual({ 23692: 30, 1334: 30, 23693: 30, 23694: 30 })
  })

  it('si la misión manda fabricarlo, los ingredientes no se cuentan dos veces', () => {
    expect(needs(309)).toEqual({ 9971: 1, 9976: 1, 8682: 1, 9977: 1 })
  })

  it('el objeto que hay que llevar encima para empezar cuenta', () => {
    expect(needs(706)).toEqual({ 9460: 1 })
  })
})

describe('las demás tablas', () => {
  it('solo trae los PNJ y los mapas que nombra una misión', () => {
    const all = releaseFixture().npcs
    expect(data.npcs).toHaveLength(all.length - 1)
    expect(data.npcs.find((npc) => npc.id === 365)).toMatchObject({
      name: { es: expect.any(String) },
      look: expect.stringMatching(/^\{/),
    })
    expect(data.mapPositions.every((map) => map.id !== 0)).toBe(true)
  })

  it('los objetos llevan su tipo, con el supertipo', () => {
    expect(data.items.find((item) => item.id === 312)).toMatchObject({
      name: { es: 'Hierro' },
      typeId: 39,
      type: { superTypeId: 9, name: { es: expect.any(String) } },
    })
  })

  it('saca de los bits de un monstruo si es jefe o archimonstruo, y ordena sus subzonas', () => {
    expect(data.monsters.find((monster) => monster.id === 4264)).toMatchObject({
      name: { es: 'Ush Galesh' },
      isBoss: true,
      isMiniBoss: false,
    })
    expect(data.monsters.find((monster) => monster.id === 2276)).toMatchObject({
      name: { es: 'Arib Abá el de los 40' },
      isBoss: false,
      isMiniBoss: true,
      subareas: [6, 69],
    })
  })

  it('un logro lleva sus objetivos y recompensas, y como misiones las de «Qf=»', () => {
    const achievement = data.achievements!.find((row) => row.id === 609)!
    expect(achievement.objectives).toHaveLength(9)
    expect(achievement.need).toEqual({ quests: [599, 601, 603, 604, 605] })
    expect(achievement.rewards!.length).toBeGreaterThan(0)
    expect(data.achievements!.find((row) => row.id === 8937)!.need).toEqual({ quests: [2552] })
  })

  it('cada subzona lleva el mundo del juego donde está; un interior no dice ninguno', () => {
    const world = (id: number) => data.subAreas!.find((row) => row.id === id)!.worldId
    // Una subzona de Zurcalia, una del Mundo de los Doce y una mazmorra, toda por dentro.
    expect([world(853), world(757), world(95)]).toEqual([16, 1, null])
  })

  it('cada subzona lleva las posiciones de sus mapas de exterior, una vez cada una', async () => {
    const rows = releaseFixture()
    const outdoor = rows.maps_information.find((row) => row.subAreaId === 757)!
    rows.maps_information.push({ ...outdoor, id: 1 }, { ...outdoor, id: 2, posX: -37 })
    const { subAreas } = await load(rows)
    const positions = (id: number) => subAreas!.find((row) => row.id === id)!.positions
    expect(positions(757)).toEqual([
      { x: -36, y: -89 },
      { x: -37, y: -89 },
    ])
    expect(positions(95)).toEqual([])
  })

  it('las mazmorras, zonas y categorías llevan su nombre y a quién pertenecen', () => {
    expect(data.dungeons!.find((dungeon) => dungeon.id === 37)).toMatchObject({ bosses: [872] })
    for (const rows of [data.dungeons, data.subAreas, data.areas, data.achievementCategories]) {
      expect(rows!.every((row) => row.name?.es)).toBe(true)
    }
    expect(data.areas!.map((area) => area.id)).toContain(data.subAreas![0]!.areaId)
  })
})

describe('un cambio de formato', () => {
  it('falla si faltan muchos nombres, en vez de guardar «Objeto 123»', async () => {
    const rows = releaseFixture()
    for (const item of rows.items) item.nameId = 0
    await expect(load(rows)).rejects.toThrow(/items\.json.*nombre/)
  })
})

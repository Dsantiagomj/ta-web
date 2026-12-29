import { describe, expect, it } from 'vitest'

import {
  cameraAt,
  closeUp,
  landing,
  lightOf,
  placeMarks,
  worldWidth,
  zoneOfRead,
  zoneStates,
  type MapSize,
} from '@/components/dofus-import/world/map-view'
import { WORLD, ZONES, zoneOf } from '@/components/dofus-import/world/zones'
import type { ResultGroup } from '@/components/dofus-import/result-view'
import { openCatalog } from '@/lib/dofus-import/catalog'
import { QUEST_CATEGORIES } from '@/lib/dofus-import/quest-categories'
import type { CaptureRead, QuestRow } from '@/lib/dofus-import/read'

// El mapamundi de «Importar desde Dofus»: qué zonas se encienden, cuánto, y qué marcas caben.

const ASTRUB = 3
const CANIA = 5
const BONTA = 16
const BONTA_SIDE = 9
const ALMANAX = 31

const group = (category: number, marked: number, read: number, total?: number): ResultGroup => ({
  category,
  name: undefined,
  marked,
  total,
  lines: Array.from({ length: read }, (_, id) => ({
    quest: { id, name: '', category, level: null, before: [] },
  })),
})
const states = (groups: ResultGroup[], gaps: [category: number, total: number][] = []) =>
  zoneStates({
    groups,
    gaps: gaps.map(([category, total]) => ({ category, name: undefined, have: 0, total })),
  }).map(({ zone, ...state }) => ({ id: zone.id, ...state }))

describe('las zonas', () => {
  it('son grupos de misiones del juego, cada uno en una sola, y su nombre cabe en el mapa', () => {
    const known = new Set(QUEST_CATEGORIES.map(([id]) => id))
    const groups = ZONES.flatMap((zone) => zone.groups)
    expect(groups.filter((id) => !known.has(id))).toEqual([])
    expect(new Set(groups).size).toBe(groups.length)
    expect(Math.max(...ZONES.map(({ name }) => name.length))).toBeLessThan(20)
  })

  it('están dentro del mapa', () => {
    for (const { name, x, y, box } of ZONES) {
      expect([name, x > 0 && x < WORLD.width && y > 0 && y < WORLD.height]).toEqual([name, true])
      expect([name, x > box[0] && x < box[2] && y > box[1] && y < box[3]]).toEqual([name, true])
    }
  })

  it('un grupo que no es un sitio no tiene zona', () => {
    expect(zoneOf(ASTRUB)?.name).toBe('Astrub')
    expect(zoneOf(BONTA_SIDE)?.name).toBe('Bonta')
    expect(zoneOf(ALMANAX)).toBeUndefined()
  })
})

describe('zoneStates', () => {
  it('cuenta lo marcado de lo que el juego da por terminado', () => {
    expect(states([group(ASTRUB, 3, 4, 10)])).toEqual([
      { id: ASTRUB, have: 3, total: 10, complete: false },
    ])
  })

  it('sin saber cuántas dice el juego, nunca está completa', () => {
    expect(states([group(ASTRUB, 4, 4)])).toEqual([
      { id: ASTRUB, have: 4, total: 4, complete: false },
    ])
    expect(states([group(ASTRUB, 4, 4, 4)])[0]).toMatchObject({ complete: true })
  })

  it('suma los grupos de la misma zona', () => {
    expect(states([group(BONTA, 5, 5, 5), group(BONTA_SIDE, 2, 2, 20)])).toEqual([
      { id: BONTA, have: 7, total: 25, complete: false },
    ])
  })

  it('una que se vio y de la que no se leyó nada también sale; lo que no está en el mapa, no', () => {
    expect(states([group(ALMANAX, 2, 2, 2)], [[CANIA, 8]])).toEqual([
      { id: CANIA, have: 0, total: 8, complete: false },
    ])
  })
})

it('lightOf: a oscuras, a medias y encendida', () => {
  const zone = ZONES[0]!
  const light = (have: number, total: number) => lightOf({ zone, have, total, complete: false })
  expect(light(0, 10)).toBe(0)
  expect(light(10, 10)).toBe(1)
  expect(light(1, 10)).toBeGreaterThan(0.3)
  expect(light(9, 10)).toBeLessThan(0.8)
})

describe('zoneOfRead', () => {
  const catalog = openCatalog({
    quests: [
      [1, 'Una', ASTRUB, 1, []],
      [2, 'Otra', CANIA, 1, []],
      [3, 'Otra más', CANIA, 1, []],
      [4, 'Ofrenda', ALMANAX, 1, []],
    ],
    achievements: [[50, 'De Cania', 45, [2, 3], []]],
    achievementCategories: { 45: 'Cania' },
  })
  const row = (id?: number): QuestRow => ({
    ...(id && { id }),
    sure: true,
    text: '',
    level: null,
    score: 1,
    box: { x0: 0, y0: 0, x1: 1, y1: 1 },
  })
  const read = (...ids: (number | undefined)[]): CaptureRead => ({
    kind: 'quests',
    rows: ids.map(row),
    groups: [],
    total: null,
  })

  it('es la de la mayoría de sus misiones', () => {
    expect(zoneOfRead(read(1, 2, 3, undefined), catalog)?.id).toBe(CANIA)
  })

  it('en una de logros, la de las misiones de los conseguidos', () => {
    const rows = [{ id: 50, done: true }]
    expect(zoneOfRead({ kind: 'achievements', rows, complete: [] }, catalog)?.id).toBe(CANIA)
    expect(
      zoneOfRead({ kind: 'achievements', rows: [{ id: 50, done: false }], complete: [] }, catalog),
    ).toBeNull()
  })

  it('no hay si nada de lo que se leyó está en el mapa', () => {
    expect(zoneOfRead(read(4), catalog)).toBeNull()
    expect(zoneOfRead(read(), catalog)).toBeNull()
    expect(zoneOfRead({ kind: 'unknown' }, catalog)).toBeNull()
    expect(zoneOfRead(undefined, catalog)).toBeNull()
  })
})

describe('placeMarks', () => {
  const all = ZONES.map((zone, index) => ({ zone, have: 1, total: 100 - index, complete: false }))
  const sizes: [string, MapSize, boolean][] = [
    ['móvil', { width: 390, height: 377, slant: 0, shift: 0 }, false],
    ['tableta', { width: 768, height: 742, slant: 0, shift: 0 }, true],
    ['portátil', { width: 616, height: 704, slant: 112, shift: 88 }, true],
    ['ordenador', { width: 950, height: 836, slant: 112, shift: 88 }, true],
    ['2560', { width: 1800, height: 928, slant: 112, shift: 88 }, true],
  ]

  it.each(sizes)('en %s ninguna se sale ni pisa a otra', (_, size, named) => {
    const marks = placeMarks(all, size, named)
    expect(marks.length).toBeGreaterThan(4)
    // Manda la zona con más misiones.
    expect(marks[0]!.zone.id).toBe(ZONES[0]!.id)
    const w = worldWidth(size)
    const x = (left: number) => (left / 100) * w
    const y = (top: number) => ((top / 100) * w * WORLD.height) / WORLD.width
    for (const [index, one] of marks.entries())
      for (const other of marks.slice(index + 1))
        expect(
          Math.abs(x(one.left) - x(other.left)) >= 44 || Math.abs(y(one.top) - y(other.top)) >= 44,
        ).toBe(true)
  })

  it('sin medir el hueco todavía, ninguna', () => {
    expect(placeMarks(all, { width: 0, height: 0, slant: 0, shift: 0 }, true)).toEqual([])
  })
})

it('closeUp: más cerca de las pequeñas, y nunca demasiado', () => {
  for (const zone of ZONES) {
    expect(closeUp(zone)).toBeGreaterThanOrEqual(1.25)
    expect(closeUp(zone)).toBeLessThanOrEqual(2.1)
  }
  expect(closeUp(zoneOf(18)!)).toBeGreaterThan(closeUp(zoneOf(27)!))
})

describe('la cámara', () => {
  const size: MapSize = { width: 950, height: 836, slant: 112, shift: 88 }

  it('nunca enseña lo que hay más allá del mapa', () => {
    for (const zone of [null, ...ZONES]) {
      const at = cameraAt(size, zone)
      expect(at.left).toBeLessThanOrEqual(size.shift)
      expect(at.top).toBeLessThanOrEqual(0)
      expect(at.left + at.width).toBeGreaterThanOrEqual(size.width - 1)
      expect(at.top + at.height).toBeGreaterThanOrEqual(size.height - 1)
    }
  })

  it('la captura cae en su zona, dentro del hueco; sin zona, donde está', () => {
    for (const zone of ZONES) {
      const { x, y } = landing(size, zone)
      expect([zone.name, Math.abs(x) <= size.width / 2, Math.abs(y) <= size.height / 2]).toEqual([
        zone.name,
        true,
        true,
      ])
    }
    expect(landing(size, null)).toEqual({ x: 0, y: 0 })
  })
})

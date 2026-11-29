import { describe, expect, it } from 'vitest'

import type { ProgressionStep } from '../../scripts/import/checklists/progression'
import { anchorProgression } from '../../scripts/import/checklists/progression-anchors'
import type { GameData, GameQuest } from '../../scripts/import/checklists/progression-game'

// Cada paso de la checklist de progresión anclado a misiones de DofusDB: las que nombra, las del
// logro que hace, las del alineamiento de Bonta y las de las series de mazmorras; dónde se para
// cada una y qué paso la termina.

const step = (n: number, text: string, closes: number[] = []): ProgressionStep => ({
  n,
  zone: 'Niv. 1 · Astrub',
  text,
  dofus: [],
  closes,
  partialCloses: [],
})

const fight = (monsterId: number) => ({
  kind: 'fight',
  monsterId,
  npcId: null,
  itemId: null,
  quantity: 1,
  text: null,
})
const exit = (dungeon: string) => ({
  kind: 'map',
  monsterId: null,
  npcId: null,
  itemId: null,
  quantity: null,
  text: `Descubre el mapa: Salida de ${dungeon}`,
})
const talk = (npcId: number) => ({
  kind: 'npc',
  monsterId: null,
  npcId,
  itemId: null,
  quantity: null,
  text: null,
})

function game(quests: GameQuest[], extra: Partial<GameData> = {}): GameData {
  return {
    quests: new Map(quests.map((quest) => [quest.dofusId, quest])),
    achievements: new Map(),
    monsters: new Map(),
    npcs: new Map(),
    items: new Map(),
    dungeons: new Map(),
    bonta: new Map(),
    series: [],
    souls: new Map(),
    ...extra,
  }
}

const quest = (
  dofusId: number,
  name: string,
  objectives: GameQuest['objectives'] = [],
): GameQuest => ({ dofusId, name, achievement: null, criterion: null, objectives, needs: [] })

const rowsOf = (result: ReturnType<typeof anchorProgression>, n: number) =>
  result.steps.get(n)!.quests.map((row) => [row.quest, row.kind])

describe('anchorProgression: las misiones que nombra', () => {
  it('la que se hace va en el último paso que la trabaja; antes, solo en el texto', () => {
    const result = anchorProgression(
      [step(1, 'Empieza «La bestia».'), step(2, 'Termina «La bestia».')],
      game([quest(30, 'La bestia')]),
    )
    expect(rowsOf(result, 1)).toEqual([])
    expect(rowsOf(result, 2)).toEqual([[30, 'mandatory']])
  })

  it('«hasta» el jefe para la misión en su combate, y el paso que la termina la lleva', () => {
    const result = anchorProgression(
      [
        step(1, '«Arbolitos» hasta el Director Grunob.'),
        step(2, 'Akademia de los Goblins. Cierra el 001.', [1]),
      ],
      game([quest(40, 'Arbolitos', [talk(1), fight(500), talk(1)])], {
        monsters: new Map([[500, 'Director Grunob']]),
      }),
    )
    const first = result.steps.get(1)!
    expect(rowsOf(result, 1)).toEqual([[40, 'mandatory']])
    expect(first.stops).toEqual([
      { quest: 40, objective: 1, later: true, text: '«Arbolitos» hasta el Director Grunob.' },
    ])
    expect(rowsOf(result, 2)).toEqual([[40, 'mandatory']])
    expect(result.steps.get(2)!.stops).toEqual([])
  })

  it('lo que solo se cita (lo pide, el paso N) no es una fila', () => {
    const result = anchorProgression(
      [step(1, 'Haz «A».'), step(2, 'Haz «B». Pide «A» (paso 001).')],
      game([quest(1, 'A'), quest(2, 'B')]),
    )
    expect(rowsOf(result, 1)).toEqual([[1, 'mandatory']])
    expect(rowsOf(result, 2)).toEqual([[2, 'mandatory']])
  })

  it('«lanza» y «toma» la toman en su paso, aunque otro la termine', () => {
    const result = anchorProgression(
      [step(1, 'Lanza «A».'), step(2, 'Entrega «A».')],
      game([quest(1, 'A')]),
    )
    expect(rowsOf(result, 1)).toEqual([[1, 'take']])
    expect(rowsOf(result, 2)).toEqual([[1, 'mandatory']])
  })
})

describe('anchorProgression: los logros', () => {
  const achievement = {
    dofusId: 9,
    name: 'Logro X',
    rows: [
      { name: 'A', quests: [1] },
      { name: 'B', quests: [2] },
      { name: 'Misión de clase', quests: [3, 4] },
    ],
  }
  const data = game([quest(1, 'A'), quest(2, 'B'), quest(3, 'C1'), quest(4, 'C2')], {
    achievements: new Map([[9, achievement]]),
  })

  it('un logro sin misiones nombradas lleva todas las suyas; la de varias, como fila genérica', () => {
    const result = anchorProgression([step(1, 'Logro «Logro X» con Ganymed.')], data)
    expect(result.steps.get(1)!.quests).toEqual([
      { quest: 1, kind: 'mandatory' },
      { quest: 2, kind: 'mandatory' },
      { quest: 3, kind: 'mandatory', label: 'Misión de clase', alternatives: [4] },
    ])
    expect(result.steps.get(1)!.achievements).toEqual([{ achievement: 9, mode: 'all', on: [] }])
  })

  it('con misiones nombradas, solo esas: el logro va en «some» con sus posiciones', () => {
    const result = anchorProgression([step(1, 'Logro «Logro X»: «B».')], data)
    expect(rowsOf(result, 1)).toEqual([[2, 'mandatory']])
    expect(result.steps.get(1)!.achievements).toEqual([{ achievement: 9, mode: 'some', on: [2] }])
  })

  it('«de «A» a «B»» es el tramo del logro, y «Termina» lleva lo que queda', () => {
    const result = anchorProgression(
      [step(1, 'Logro «Logro X», de «A» a «B».'), step(2, 'Termina el logro «Logro X».')],
      data,
    )
    expect(rowsOf(result, 1)).toEqual([
      [1, 'mandatory'],
      [2, 'mandatory'],
    ])
    expect(rowsOf(result, 2)).toEqual([[3, 'mandatory']])
  })

  it('un logro citado (para el logro, requisito de) no se expande', () => {
    const result = anchorProgression([step(1, 'Haz «A». Es requisito de «Logro X».')], data)
    expect(rowsOf(result, 1)).toEqual([[1, 'mandatory']])
  })
})

describe('anchorProgression: el alineamiento de Bonta', () => {
  it('«Bonta del N al M» son esas misiones, y «hasta que «Q» pida» para en su combate', () => {
    const data = game(
      [quest(55, 'Uno'), quest(56, 'Dos'), quest(57, 'Tres', [talk(1), fight(600), talk(1)])],
      {
        bonta: new Map([
          [1, 55],
          [2, 56],
          [3, 57],
        ]),
        monsters: new Map([[600, 'Crujidor Legendario']]),
      },
    )
    const result = anchorProgression(
      [
        step(1, 'Bonta del 1 al 3, hasta que «Tres» pida el Crujidor Legendario.'),
        step(2, 'Picos Rocosos. Cierra el 001.', [1]),
      ],
      data,
    )
    expect(rowsOf(result, 1)).toEqual([
      [55, 'mandatory'],
      [56, 'mandatory'],
      [57, 'mandatory'],
    ])
    expect(result.steps.get(1)!.stops.map((stop) => [stop.quest, stop.objective])).toEqual([
      [57, 1],
    ])
    expect(rowsOf(result, 2)).toEqual([[57, 'mandatory']])
  })
})

describe('anchorProgression: las series de mazmorras', () => {
  const data = game(
    [
      quest(153, 'El amo de las llaves', [
        fight(1),
        exit('la Mazmorra de los Esqueletos'),
        fight(2),
        exit('la Mazmorra de los Tofus'),
      ]),
      quest(154, 'Los esbirros', [fight(3), exit('la Mazmorra de los Escarahojas')]),
    ],
    {
      dungeons: new Map([
        ['Mazmorra de los Esqueletos', [1]],
        ['Mazmorra de los Tofus', [2]],
        ['Mazmorra de los Escarahojas', [3]],
      ]),
      series: [{ name: 'La vuelta al mundo', quests: [153, 154] }],
    },
  )

  it('cada mazmorra hecha avanza la misión de la serie que la pide, en su orden', () => {
    const result = anchorProgression(
      [
        step(1, 'Mazmorra de los Esqueletos.'),
        step(2, 'Prepara llaves antes de la Mazmorra de los Escarahojas.'),
        step(3, 'Mazmorra de los Tofus y Mazmorra de los Escarahojas.'),
      ],
      data,
    )
    expect(rowsOf(result, 1)).toEqual([[153, 'mandatory']])
    expect(
      result.steps.get(1)!.stops.map((stop) => [stop.quest, stop.objective, stop.later]),
    ).toEqual([[153, 2, true]])
    expect(rowsOf(result, 2)).toEqual([])
    expect(rowsOf(result, 3)).toEqual([
      [153, 'mandatory'],
      [154, 'mandatory'],
    ])
  })

  it('una mazmorra fuera de orden no cuenta para la serie y se informa', () => {
    const result = anchorProgression([step(1, 'Mazmorra de los Tofus.')], data)
    expect(rowsOf(result, 1)).toEqual([])
    expect(result.report.outOfOrder).toEqual([
      { step: 1, series: 'La vuelta al mundo', dungeon: 'Mazmorra de los Tofus' },
    ])
  })
})

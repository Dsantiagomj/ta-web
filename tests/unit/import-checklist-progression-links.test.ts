import { describe, expect, it } from 'vitest'

import type { ProgressionStep } from '../../scripts/import/checklists/progression'
import {
  linkProgression,
  mentionsOf,
  type NameIndex,
} from '../../scripts/import/checklists/progression-links'

// Lo que nombra cada paso de la checklist de progresión, casado por su nombre exacto con lo que
// hay en la base. Solo se enlaza lo que casa con un único registro.

const step = (n: number, text: string): ProgressionStep => ({
  n,
  zone: 'Niv. 1 · Incarnam',
  text,
  dofus: [],
  closes: [],
  partialCloses: [],
})

const index = (entries: Partial<Record<keyof NameIndex, [string, unknown][]>>): NameIndex => ({
  quests: new Map((entries.quests ?? []) as [string, number[]][]),
  achievements: new Map((entries.achievements ?? []) as [string, number[]][]),
  monsters: new Map((entries.monsters ?? []) as [string, number[]][]),
  npcs: new Map((entries.npcs ?? []) as [string, number[]][]),
  dungeons: new Map((entries.dungeons ?? []) as [string, number[][]][]),
})

describe('mentionsOf', () => {
  it('lo que va tras «Logro» o «del logro», y la lista que sigue, es un logro', () => {
    const text =
      'Logros «De cabo acabo», «¡A sus órdenes!» y «Ordeno y mando». Del logro «Las leguas muertas» haz solo «Puerta negra personal».'
    expect(mentionsOf(text).map((m) => [m.name, m.achievement])).toEqual([
      ['De cabo acabo', true],
      ['¡A sus órdenes!', true],
      ['Ordeno y mando', true],
      ['Las leguas muertas', true],
      ['Puerta negra personal', false],
    ])
  })

  it('tras los dos puntos de un logro vienen sus misiones', () => {
    const text = 'Logro «Misterios del Krosmoz»: «El fin del reinado» y «¡Cuidado con la bestia!».'
    expect(mentionsOf(text).map((m) => m.achievement)).toEqual([true, false, false])
  })

  it('«lanza» y «toma» la toman; «opcional» detrás, opcional; si no, se hace', () => {
    const text =
      'Lanza todo «A» y «B», pero haz solo «C». Toma «D». Luego «E». «F» en [-76,-46] es opcional.'
    expect(mentionsOf(text).map((m) => [m.name, m.kind])).toEqual([
      ['A', 'take'],
      ['B', 'take'],
      ['C', 'mandatory'],
      ['D', 'take'],
      ['E', 'mandatory'],
      ['F', 'optional'],
    ])
  })

  it('lo que se deja para más tarde no se hace en el paso', () => {
    const [mention] = mentionsOf('Deja «Un campo de minas» para el nivel 130.')
    expect(mention.deferred).toBe(true)
  })
})

describe('linkProgression', () => {
  it('enlaza la misión y el logro de nombre único y deja como texto lo ambiguo o lo que falta', () => {
    const report = linkProgression(
      [step(1, 'Logro «Al partir» con «Respuestas para todo», «Doble» y «Nada».')],
      index({
        quests: [
          ['Respuestas para todo', [10]],
          ['Doble', [11, 12]],
        ],
        achievements: [['Al partir', [50]]],
      }),
    )
    expect(report.links.get(1)).toMatchObject({
      quests: [{ quest: 10, kind: 'mandatory' }],
      achievements: [50],
    })
    expect(report.unresolved).toEqual([
      { step: 1, kind: 'misión o logro', name: 'Doble', reason: 'varios' },
      { step: 1, kind: 'misión o logro', name: 'Nada', reason: 'ninguno' },
    ])
  })

  it('un nombre sin misión pero con un logro es el logro', () => {
    const report = linkProgression(
      [step(1, '«Azul turquesa»: lanza «Dragones y chapuzonas».')],
      index({ quests: [['Dragones y chapuzonas', [20]]], achievements: [['Azul turquesa', [60]]] }),
    )
    expect(report.links.get(1)).toMatchObject({
      quests: [{ quest: 20, kind: 'take' }],
      achievements: [60],
    })
  })

  it('una misión que se hace en varios pasos va en el último; antes, solo en el texto', () => {
    const report = linkProgression(
      [
        step(1, '«La bestia interior» hasta que pida el Maxilubo.'),
        step(2, 'Lanza «Otra».'),
        step(3, 'Termina «La bestia interior».'),
      ],
      index({
        quests: [
          ['La bestia interior', [30]],
          ['Otra', [31]],
        ],
      }),
    )
    expect(report.links.get(1)!.quests).toEqual([])
    expect(report.links.get(2)!.quests).toEqual([{ quest: 31, kind: 'take' }])
    expect(report.links.get(3)!.quests).toEqual([{ quest: 30, kind: 'mandatory' }])
    expect(report.textOnly).toEqual([{ step: 1, name: 'La bestia interior', last: 3 }])
  })

  it('los jefes de la mazmorra que nombra y del nombre entre paréntesis; el PNJ tras «con»', () => {
    const report = linkProgression(
      [
        step(
          1,
          'Logro «X» con Ganymed, y haz la Mazmorra de los Tofus y el Castillo de Arena (Mob Lasponja).',
        ),
        step(2, 'Habla con la Enviada de los Doce y con Nadie Conocido.'),
      ],
      index({
        monsters: [['Mob Lasponja', [700]]],
        dungeons: [
          ['Mazmorra de los Tofus', [[701]]],
          ['Mazmorra', [[1], [2]]],
        ],
        npcs: [
          ['Ganymed', [900]],
          ['Enviada de los Doce', [901]],
        ],
      }),
    )
    expect(report.links.get(1)).toMatchObject({ bosses: [701, 700], npc: 900 })
    expect(report.links.get(2)).toMatchObject({ npc: 901 })
    expect(report.unresolved.filter((u) => u.kind === 'PNJ')).toEqual([])
  })

  it('el PNJ que no está en la base se informa por su nombre, sin el resto de la frase', () => {
    const report = linkProgression(
      [
        step(
          1,
          'Habla con Duncan a la salida y con el Espíritu Volátil de la Cueva y aprende algo.',
        ),
      ],
      index({}),
    )
    expect(report.unresolved.map((u) => u.name)).toEqual(['Duncan', 'Espíritu Volátil de la Cueva'])
  })
})

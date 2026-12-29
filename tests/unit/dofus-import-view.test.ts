import { describe, expect, it } from 'vitest'

import { describeCapture } from '@/components/dofus-import/describe-capture'
import { groupsOf, resultView } from '@/components/dofus-import/result-view'
import { openCatalog } from '@/lib/dofus-import/catalog'
import { combine } from '@/lib/dofus-import/combine'
import type { CaptureRead, QuestRow } from '@/lib/dofus-import/read'

// Lo que «Importar desde Dofus» dice de cada captura y cómo ordena el resultado.

const ASTRUB = 3
const CANIA = 5
const catalog = openCatalog({
  quests: [
    [1, 'La primera', ASTRUB, 20, []],
    [2, 'La segunda', ASTRUB, 10, []],
    [3, 'La tercera', ASTRUB, null, []],
    [4, 'La de Cania', CANIA, 60, [1]],
  ],
  achievements: [[50, 'Vecino de Astrub', 45, [2], []]],
  achievementCategories: { 45: 'Astrub' },
})
const row = (id: number | undefined, sure = true): QuestRow => ({
  ...(id !== undefined && { id }),
  sure,
  text: 'leído',
  level: null,
  score: 1,
  box: { x0: 0, y0: 0, x1: 1, y1: 1 },
})
const quests = (change: object = {}): CaptureRead => ({
  kind: 'quests',
  rows: [],
  groups: [],
  total: null,
  ...change,
})
const said = (read: CaptureRead, accepted?: boolean) =>
  describeCapture({ state: 'done', read, accepted }, catalog)

describe('describeCapture', () => {
  it('dice en qué va una que aún no se leyó', () => {
    expect(describeCapture({ state: 'queued' }, catalog)).toEqual({ title: 'En cola' })
    expect(describeCapture({ state: 'reading' }, catalog)).toEqual({ title: 'Leyendo…' })
    expect(describeCapture({ state: 'failed' }, catalog)).toMatchObject({
      title: 'No pudimos leerla',
      bad: true,
    })
  })

  it('dice qué hacer con la que no sirve', () => {
    expect(said({ kind: 'unknown' })).toMatchObject({ title: 'No la reconocemos', bad: true })
    expect(said(quests({ issue: 'in-progress' }))).toEqual({
      title: 'Son misiones en proceso',
      detail: 'Entra en «Terminadas» y repite la captura.',
      bad: true,
    })
    expect(said({ kind: 'achievements', issue: 'account', rows: [], complete: [] })).toEqual({
      title: 'Son los logros de toda la cuenta',
      detail: 'Cámbialo a «Personaje» y repite la captura.',
      bad: true,
    })
  })

  it('cuenta lo leído, en singular y en plural', () => {
    expect(said(quests({ rows: [row(1), row(2, false)] }))).toEqual({
      title: '1 misión leída',
      detail: '1 fila por revisar.',
    })
    expect(said(quests({ rows: [row(1), row(2)] }))).toEqual({
      title: '2 misiones leídas',
      detail: undefined,
    })
    expect(said(quests({ groups: [{ category: ASTRUB, count: 2 }] }))).toMatchObject({
      title: '1 grupo',
    })
    const rows = [
      { id: 50, done: true },
      { id: 51, done: false },
    ]
    expect(said({ kind: 'achievements', rows, complete: [45] })).toEqual({
      title: '1 logro conseguido',
      detail: '1 pendiente, sin marcar. Al 100 %: Astrub.',
    })
  })

  it('si no se ve la pestaña pregunta, hasta que se le dice que sí', () => {
    const read = quests({ issue: 'no-tab', rows: [row(1)] })
    expect(said(read)).toMatchObject({
      title: '1 misión leída',
      question: '¿Son misiones terminadas?',
    })
    expect(said(read, true)).not.toHaveProperty('question')
  })
})

describe('resultView', () => {
  const view = (reads: CaptureRead[], choices = new Map<number, boolean>()) =>
    resultView(combine(reads, catalog, choices), catalog)

  it('ordena los grupos de mayor a menor y las misiones por nivel, con su porqué', () => {
    const { count, reasons, groups, achievements } = view([
      quests({ rows: [row(4), row(3)] }),
      { kind: 'achievements', rows: [{ id: 50, done: true }], complete: [] },
    ])
    expect(count).toBe(4)
    expect(reasons).toEqual([
      ['read', 2],
      ['achievement', 1],
      ['before', 1],
    ])
    expect(
      groups.map(({ name, lines }) => [name, lines.map((l) => [l.quest.id, l.reason])]),
    ).toEqual([
      [
        'Astrub',
        [
          [3, 'read'],
          [2, 'achievement'],
          [1, 'before'],
        ],
      ],
      ['Cania', [[4, 'read']]],
    ])
    expect(achievements).toEqual(['Vecino de Astrub'])
  })

  it('la desmarcada sigue en la lista, sin contar', () => {
    const { count, groups } = view([quests({ rows: [row(1), row(2)] })], new Map([[1, false]]))
    expect(count).toBe(1)
    expect(groups[0]).toMatchObject({ marked: 1 })
    expect(groups[0]!.lines.map((line) => [line.quest.id, line.reason])).toEqual([
      [2, 'read'],
      [1, undefined],
    ])
  })

  it('la desmarcada se va con la captura que la traía', () => {
    const { groups } = view([quests({ rows: [row(2)] })], new Map([[1, false]]))
    expect(groups[0]!.lines.map((line) => line.quest.id)).toEqual([2])
  })

  it('la dudosa que se marcó y se desmarcó solo está entre las que hay que revisar', () => {
    const choices = new Map([[1, false]])
    const result = combine([quests({ rows: [row(1, false)] })], catalog, choices)
    expect([...result.doubts.keys()]).toEqual([1])
    expect(resultView(result, catalog).groups).toEqual([])
  })

  it('dice cuántas faltan por grupo y cuántas hay en los que no se vieron', () => {
    const { gaps, unseen } = view([
      quests({
        rows: [row(1)],
        groups: [
          { category: ASTRUB, count: 2 },
          { category: CANIA, count: 1 },
        ],
        total: 10,
      }),
    ])
    // Cania está completa: su única misión se da por hecha.
    expect(gaps).toEqual([{ category: ASTRUB, name: 'Astrub', have: 1, total: 2 }])
    expect(unseen).toBe(7)
  })

  it('lo marcado de un grupo que no se vio ya no falta', () => {
    const all = view([quests({ rows: [row(1), row(2)], total: 2 })])
    expect(all.unseen).toBe(0)
    expect(all.gaps).toEqual([])
    expect(view([quests({ rows: [row(1), row(2)], total: 5 })]).unseen).toBe(3)
  })
})

describe('groupsOf', () => {
  const view = resultView(
    combine(
      [
        quests({
          rows: [row(1)],
          groups: [
            { category: ASTRUB, count: 2 },
            { category: CANIA, count: 7 },
          ],
        }) as never,
      ],
      catalog,
    ),
    catalog,
  )

  it('da los grupos de una zona, con lo leído y con lo que solo se vio', () => {
    expect(groupsOf(view, [ASTRUB, CANIA])).toMatchObject([
      { category: ASTRUB, marked: 1, total: 2, lines: [{ quest: { id: 1 } }] },
      { category: CANIA, marked: 0, total: 7, lines: [] },
    ])
  })

  it('de lo que no se sabe nada, nada', () => {
    expect(groupsOf(view, [99])).toEqual([])
  })
})

import { describe, expect, it } from 'vitest'

import {
  isMarkDone,
  joinQuestMarks,
  markChange,
  parseQuestMark,
  questMarkAttr,
} from '@/lib/checklists/progress/quest-mark'

const having =
  (...ids: number[]) =>
  (id: number) =>
    ids.includes(id)

describe('lo que marca una fila', () => {
  it('va y vuelve del atributo: alternativas con espacios, todas con +', () => {
    expect(questMarkAttr([5])).toBe('5')
    expect(questMarkAttr([6, 7])).toBe('6 7')
    expect(questMarkAttr([6, 7], true)).toBe('6+7')
    expect(questMarkAttr([])).toBeUndefined()
    expect(questMarkAttr(undefined)).toBeUndefined()
    expect(parseQuestMark('5')).toEqual({ ids: [5], rows: [[5]] })
    expect(parseQuestMark('6 7')).toEqual({ ids: [6, 7], rows: [[6, 7]] })
    expect(parseQuestMark('6+7')).toEqual({ ids: [6, 7], rows: [[6], [7]] })
    expect(parseQuestMark('')).toEqual({ ids: [], rows: [] })
  })

  it('unas alternativas: hecha con cualquiera, marca la primera y desmarca las hechas', () => {
    const mark = parseQuestMark('6 7 8')
    expect(isMarkDone(mark, having())).toBe(false)
    expect(isMarkDone(mark, having(7))).toBe(true)
    expect(markChange(mark, having())).toEqual({ on: true, ids: [6] })
    expect(markChange(mark, having(7, 8))).toEqual({ on: false, ids: [7, 8] })
  })

  it('las que van todas: hecha solo con todas; completa las que faltan y no toca la que había', () => {
    const mark = parseQuestMark('6+7+8')
    expect(isMarkDone(mark, having(6, 7))).toBe(false)
    expect(isMarkDone(mark, having(6, 7, 8))).toBe(true)
    expect(markChange(mark, having())).toEqual({ on: true, ids: [6, 7, 8] })
    expect(markChange(mark, having(7))).toEqual({ on: true, ids: [6, 8] })
    expect(markChange(mark, having(6, 7, 8))).toEqual({ on: false, ids: [6, 7, 8] })
    expect(isMarkDone(parseQuestMark(''), having())).toBe(false)
  })

  it('todas las de un logro: cada fila con la suya, y de las que son a elegir basta una', () => {
    expect(joinQuestMarks(['5', '6 7', undefined, '8+9'])).toBe('5+6 7+8+9')
    expect(joinQuestMarks([undefined])).toBeUndefined()
    // Los finales de una misión, cada uno con el suyo delante: basta con marcar uno.
    expect(joinQuestMarks(['5', '6 7', '7 6'])).toBe('5+6 7')
    const mark = parseQuestMark('5+6 7+8+9')
    expect(mark).toEqual({ ids: [5, 6, 7, 8, 9], rows: [[5], [6, 7], [8], [9]] })
    expect(isMarkDone(mark, having(5, 7, 8))).toBe(false)
    expect(isMarkDone(mark, having(5, 7, 8, 9))).toBe(true)
    expect(markChange(mark, having(7, 9))).toEqual({ on: true, ids: [5, 8] })
    expect(markChange(mark, having(5, 7, 8, 9))).toEqual({ on: false, ids: [5, 7, 8, 9] })
  })
})

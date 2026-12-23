import { describe, expect, it } from 'vitest'

import {
  isMarkDone,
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
    expect(parseQuestMark('5')).toEqual({ ids: [5], all: false })
    expect(parseQuestMark('6 7')).toEqual({ ids: [6, 7], all: false })
    expect(parseQuestMark('6+7')).toEqual({ ids: [6, 7], all: true })
    expect(parseQuestMark('')).toEqual({ ids: [], all: false })
  })

  it('unas alternativas: hecha con cualquiera, marca la primera y desmarca las hechas', () => {
    const mark = { ids: [6, 7, 8], all: false }
    expect(isMarkDone(mark, having())).toBe(false)
    expect(isMarkDone(mark, having(7))).toBe(true)
    expect(markChange(mark, having())).toEqual({ on: true, ids: [6] })
    expect(markChange(mark, having(7, 8))).toEqual({ on: false, ids: [7, 8] })
  })

  it('las que van todas: hecha solo con todas; completa las que faltan y no toca la que había', () => {
    const mark = { ids: [6, 7, 8], all: true }
    expect(isMarkDone(mark, having(6, 7))).toBe(false)
    expect(isMarkDone(mark, having(6, 7, 8))).toBe(true)
    expect(markChange(mark, having())).toEqual({ on: true, ids: [6, 7, 8] })
    expect(markChange(mark, having(7))).toEqual({ on: true, ids: [6, 8] })
    expect(markChange(mark, having(6, 7, 8))).toEqual({ on: false, ids: [6, 7, 8] })
    expect(isMarkDone({ ids: [], all: true }, having())).toBe(false)
  })
})

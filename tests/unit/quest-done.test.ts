import { describe, expect, it } from 'vitest'

import { isQuestDone, markQuest } from '@/lib/checklists/progress/quest-done'
import { emptyProgress, type Progress } from '@/lib/checklists/progress/store'

const NOW = 1_700_000_000_000

const withQuests = (quests: Progress['quests'], extra: Partial<Progress> = {}): Progress => ({
  ...emptyProgress(),
  quests,
  ...extra,
})

describe('isQuestDone', () => {
  it('solo es cierto con la misión guardada como hecha', () => {
    const p = withQuests({ 10: { o: 'done', at: 1 }, 11: { o: 2, at: 1 } })
    expect(isQuestDone(p, 10)).toBe(true)
    expect(isQuestDone(p, 11)).toBe(false)
    expect(isQuestDone(p, 12)).toBe(false)
  })

  it('cuenta la que marcó una checklist', () => {
    const p = withQuests({ 10: { o: 'done', by: { c: 3, s: 'a' }, at: 1 } })
    expect(isQuestDone(p, 10)).toBe(true)
  })
})

describe('markQuest', () => {
  it('marca la misión sin checklist, y toda checklist la lee como hecha', () => {
    const before = emptyProgress()
    const next = markQuest(before, 10, true, NOW)
    expect(next.quests[10]).toEqual({ o: 'done', at: NOW })
    expect(before.quests[10]).toBeUndefined()
  })

  it('una misión a medias pasa a hecha', () => {
    const next = markQuest(withQuests({ 10: { o: 2, by: { c: 3, s: 'a' }, at: 1 } }), 10, true, NOW)
    expect(next.quests[10]).toEqual({ o: 'done', at: NOW })
  })

  it('una ya hecha queda como estaba', () => {
    const p = withQuests({ 10: { o: 'done', by: { c: 3, s: 'a' }, at: 1 } })
    expect(markQuest(p, 10, true, NOW)).toBe(p)
  })

  it('desmarcar deja marca de borrado, para que la sincronización la borre también', () => {
    const next = markQuest(withQuests({ 10: { o: 'done', at: 1 } }), 10, false, NOW)
    expect(next.quests[10]).toBeUndefined()
    expect(next.gone?.quests).toEqual({ 10: NOW })
  })

  it('desmarca el paso de la checklist que la marcó, como al desmarcarla allí', () => {
    const p = withQuests(
      { 10: { o: 'done', by: { c: 3, s: 'a' }, at: 1 } },
      { steps: { a: { done: true, at: 1 }, b: { done: true, at: 1 } } },
    )
    const next = markQuest(p, 10, false, NOW)
    expect(next.steps).toEqual({ a: { done: false, at: NOW }, b: { done: true, at: 1 } })
    expect(p.steps.a).toEqual({ done: true, at: 1 })
  })

  it('desmarcar una que no está hecha no cambia nada', () => {
    const p = withQuests({ 11: { o: 2, at: 1 } })
    expect(markQuest(p, 10, false, NOW)).toBe(p)
    expect(markQuest(p, 11, false, NOW)).toBe(p)
  })

  it('guarda claves como __proto__ como entradas propias', () => {
    const next = markQuest(emptyProgress(), '__proto__' as unknown as number, true, NOW)
    expect(Object.hasOwn(next.quests, '__proto__')).toBe(true)
  })
})

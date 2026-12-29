// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { PROGRESS_EVENT, PROGRESS_KEY } from '@/lib/browser-storage/keys'
import { emptyGone, emptyProgress, type Progress } from '@/lib/checklists/progress/store'
import { joinWhenApart } from '@/lib/progress-sync/when-apart'

// El motor que junta lo guardado aparte (join.ts) solo baja si hay algo que juntar.

const { joinApart } = vi.hoisted(() => ({ joinApart: vi.fn() }))
vi.mock('@/lib/progress-sync/join', () => ({ joinApart }))

const done = { o: 'done' as const, at: 1 }
const save = (progress: Partial<Progress>) =>
  localStorage.setItem(PROGRESS_KEY, JSON.stringify({ ...emptyProgress(), ...progress }))
/** Cuántas veces se pidió juntar, con lo que baja por `import()` ya resuelto. */
const joins = async () => {
  await vi.dynamicImportSettled()
  return joinApart.mock.calls.length
}

let stop: () => void
const start = () => {
  stop = joinWhenApart(localStorage)
}
beforeEach(() => joinApart.mockClear())
afterEach(() => {
  stop()
  localStorage.clear()
})

describe('joinWhenApart', () => {
  it('sin progreso, o con todo compartido, no lo pide', async () => {
    start()
    expect(await joins()).toBe(0)
    stop()
    save({ quests: { 10: done, '-40': done }, steps: { 'paso-1': { done: true, at: 1 } } })
    start()
    expect(await joins()).toBe(0)
  })

  it.each([
    ['una misión', { quests: { '7:10': done } }],
    ['una fila genérica', { quests: { '7:-40': done } }],
    ['una quitada', { gone: { ...emptyGone(), quests: { '7:10': 5 } } }],
  ])('con %s solo en una checklist, sí', async (_, progress) => {
    save(progress)
    start()
    expect(await joins()).toBe(1)
    expect(joinApart).toHaveBeenCalledWith(localStorage)
  })

  it.each([PROGRESS_EVENT, 'storage', 'pageshow'])(
    'si llega después (%s), también',
    async (wake) => {
      start()
      save({ quests: { 10: done } })
      window.dispatchEvent(new Event(wake))
      expect(await joins()).toBe(0)
      save({ quests: { '7:10': done } })
      window.dispatchEvent(new Event(wake))
      expect(await joins()).toBe(1)
    },
  )

  it('al dejarlo ya no junta, tampoco lo que se estaba bajando', async () => {
    save({ quests: { '7:10': done } })
    start()
    stop()
    window.dispatchEvent(new Event(PROGRESS_EVENT))
    expect(await joins()).toBe(0)
  })
})

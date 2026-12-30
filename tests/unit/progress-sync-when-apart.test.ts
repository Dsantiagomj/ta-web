// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import {
  LOCK_KEY,
  PROGRESS_EVENT,
  PROGRESS_KEY,
  SHARED_UNTIL_KEY,
} from '@/lib/browser-storage/keys'
import { emptyGone, emptyProgress, type Progress } from '@/lib/checklists/progress/store'
import { joinWhenApart } from '@/lib/progress-sync/when-apart'

// El motor que junta lo guardado aparte (join.ts) solo baja si hay algo que juntar.

const { hasApart, joinApart, sync } = vi.hoisted(() => ({
  hasApart: vi.fn(() => true),
  joinApart: vi.fn(),
  sync: { flush: vi.fn(async () => {}), pull: vi.fn(async () => {}) },
}))
vi.mock('@/lib/progress-sync/join', () => ({ hasApart, joinApart }))
vi.mock('@/lib/progress-sync/start', () => ({ activeSync: () => sync }))

const done = { o: 'done' as const, at: 1 }
const save = (progress: Partial<Progress>) =>
  localStorage.setItem(PROGRESS_KEY, JSON.stringify({ ...emptyProgress(), ...progress }))
/** Cuántas veces se pidió juntar, con lo que baja por `import()` ya resuelto. */
const joins = async () => {
  await vi.dynamicImportSettled()
  await new Promise((resolve) => setTimeout(resolve))
  return joinApart.mock.calls.length
}

let stop: () => void
const start = () => {
  stop = joinWhenApart(localStorage)
}
beforeEach(() => void vi.clearAllMocks())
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

  it('lo que otra pestaña apunta para enviar no la despierta', async () => {
    start()
    save({ quests: { '7:10': done } })
    window.dispatchEvent(new StorageEvent('storage', { key: LOCK_KEY }))
    expect(await joins()).toBe(0)
    window.dispatchEvent(new StorageEvent('storage', { key: PROGRESS_KEY }))
    expect(await joins()).toBe(1)
  })

  it('antes de juntar manda lo suyo y trae lo de los demás aparatos', async () => {
    save({ quests: { '7:10': done } })
    start()
    expect(await joins()).toBe(1)
    const order = [sync.flush, sync.pull, joinApart].map((f) => f.mock.invocationCallOrder[0]!)
    expect(order).toEqual([...order].sort((a, b) => a - b))
  })

  it('con lo ya juntado no pide nada a la cuenta, por más que cambie el progreso', async () => {
    hasApart.mockReturnValueOnce(false).mockReturnValueOnce(false)
    save({ quests: { 10: done }, gone: { ...emptyGone(), quests: { '7:10': 2 } } })
    start()
    expect(await joins()).toBe(0)
    window.dispatchEvent(new Event('storage'))
    expect(await joins()).toBe(0)
    expect([sync.flush, sync.pull].map((f) => f.mock.calls.length)).toEqual([0, 0])
  })

  it('si otra pestaña ya sabe que Premium se acabó, no junta', async () => {
    save({ quests: { '7:10': done } })
    localStorage.setItem(SHARED_UNTIL_KEY, '5')
    start()
    expect(await joins()).toBe(0)
    // Tampoco si se entera mientras trae lo de la cuenta.
    localStorage.removeItem(SHARED_UNTIL_KEY)
    sync.pull.mockImplementationOnce(async () => localStorage.setItem(SHARED_UNTIL_KEY, '5'))
    window.dispatchEvent(new Event('pageshow'))
    expect(await joins()).toBe(0)
    expect(sync.pull).toHaveBeenCalledOnce()
  })

  it('al dejarlo ya no junta, tampoco lo que se estaba bajando', async () => {
    save({ quests: { '7:10': done } })
    start()
    stop()
    window.dispatchEvent(new Event(PROGRESS_EVENT))
    expect(await joins()).toBe(0)
  })
})

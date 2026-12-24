// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { GUEST_KEY, STATE_KEY } from '@/lib/browser-storage/keys'
import { parseProgress, PROGRESS_KEY, type Progress } from '@/lib/checklists/progress/store'
import { emptyGone } from '@/lib/checklists/progress/store'

// Dos pestañas que marcan casi a la vez: la segunda guarda sin haber visto la marca de la primera.
// Cada pestaña es el código del progreso cargado aparte, sobre el mismo localStorage; `unseen`
// guarda con lo que esa pestaña veía antes de que le llegara lo de la otra.

type Change = (p: Progress, now: number) => Progress
const step =
  (id: string): Change =>
  (p, at) => ({ ...p, steps: { ...p.steps, [id]: { done: true, at } } })
const soul =
  (id: number, n = 1): Change =>
  (p, at) => ({
    ...p,
    souls: { ...p.souls, [id]: at },
    ...(n > 1 && { soulCounts: { ...p.soulCounts, [id]: n } }),
  })
const dropSoul =
  (id: number): Change =>
  (p, at) => {
    const { [id]: _gone, ...souls } = p.souls
    const gone = p.gone ?? emptyGone()
    return { ...p, souls, gone: { ...gone, souls: { ...gone.souls, [id]: at } } }
  }

async function openTab() {
  vi.resetModules()
  const { followProgress } = await import('@/lib/checklists/progress/follow')
  const { updateProgress } = await import('@/lib/checklists/progress/store')
  const { restoreGuest, stashGuest } = await import('@/lib/progress-sync/guest')
  const view = followProgress(localStorage, () => {})
  opened.push(view)
  return {
    view,
    stash: () => stashGuest(localStorage),
    restoreGuest: () => restoreGuest(localStorage),
    mark: (change: Change) => view.update(change),
    /** Otro progreso, como al cambiar de personaje (switch.ts). */
    replace: (next: (p: Progress) => Progress) =>
      updateProgress(localStorage, next, { other: true }),
  }
}
let opened: { stop(): void }[] = []

const text = () => localStorage.getItem(PROGRESS_KEY)
const put = (value: string | null) =>
  value === null ? localStorage.removeItem(PROGRESS_KEY) : localStorage.setItem(PROGRESS_KEY, value)
/** El personaje al que va lo de este navegador; `null`, sin sesión. */
const bind = (profile: string | null) =>
  profile
    ? localStorage.setItem(STATE_KEY, JSON.stringify({ profile }))
    : localStorage.removeItem(STATE_KEY)
const saved = () => parseProgress(text())
const steps = () => Object.keys(saved().steps).sort()
/** El navegador avisa a las pestañas de que cambió lo guardado. */
const tell = () => window.dispatchEvent(new StorageEvent('storage', { key: PROGRESS_KEY }))
/** `write` sin haber visto lo que se guardó desde `seen`. */
const unseen = (seen: string | null, write: () => unknown) => {
  put(seen)
  write()
}

beforeEach(() => {
  vi.useFakeTimers({ now: 1_000_000 })
  localStorage.clear()
  opened = []
})
afterEach(() => {
  opened.forEach((view) => view.stop())
  vi.useRealTimers()
})

describe('dos pestañas marcan casi a la vez', () => {
  it('quedan las dos marcas, y las dos pestañas las ven', async () => {
    const [a, b] = [await openTab(), await openTab()]
    const before = text()
    a.mark(step('uno'))
    unseen(before, () => b.mark(step('dos')))
    expect(steps()).toEqual(['dos'])
    tell()
    expect(steps()).toEqual(['dos', 'uno'])
    expect(Object.keys(a.view.progress.steps).sort()).toEqual(['dos', 'uno'])
    expect(Object.keys(b.view.progress.steps).sort()).toEqual(['dos', 'uno'])
  })

  it('no se responden sin fin: tras arreglarlo, ningún aviso más escribe', async () => {
    const [a, b] = [await openTab(), await openTab()]
    a.mark(step('uno'))
    unseen(null, () => b.mark(step('dos')))
    tell()
    const settled = text()
    for (let i = 0; i < 5; i++) tell()
    expect(text()).toBe(settled)
  })

  it('una marca que ya se vio y otra pestaña vuelve a pisar también se recupera', async () => {
    const [a, b, c] = [await openTab(), await openTab(), await openTab()]
    a.mark(step('uno'))
    b.mark(step('dos'))
    tell()
    unseen(null, () => c.mark(step('tres')))
    tell()
    tell()
    expect(steps()).toEqual(['dos', 'tres', 'uno'])
  })

  it('la pestaña pisada marca otra cosa antes de enterarse: quedan las tres', async () => {
    const [a, b] = [await openTab(), await openTab()]
    a.mark(step('uno'))
    unseen(null, () => b.mark(step('dos')))
    a.mark(step('tres'))
    tell()
    tell()
    expect(steps()).toEqual(['dos', 'tres', 'uno'])
  })

  it('si al recuperarla no cabe, vuelve cuando haya sitio', async () => {
    const [a, b] = [await openTab(), await openTab()]
    a.mark(step('uno'))
    unseen(null, () => b.mark(step('dos')))
    const full = vi.spyOn(localStorage, 'setItem').mockImplementation(() => {
      throw new DOMException('lleno', 'QuotaExceededError')
    })
    tell()
    expect(full).toHaveBeenCalled()
    full.mockRestore()
    expect(steps()).toEqual(['dos'])
    tell()
    expect(steps()).toEqual(['dos', 'uno'])
  })

  it('varias marcas seguidas vuelven con su último valor', async () => {
    const [a, b] = [await openTab(), await openTab()]
    a.mark(soul(62, 3))
    vi.setSystemTime(1_000_005)
    a.mark((p, at) => ({ ...p, souls: { ...p.souls, 62: at }, soulCounts: {} }))
    a.mark(soul(63, 4))
    unseen(null, () => b.mark(step('dos')))
    tell()
    expect(saved()).toMatchObject({ souls: { 62: 1_000_005 }, soulCounts: { 63: 4 } })
    expect(saved().soulCounts).toEqual({ 63: 4 })
  })

  it('la misma clave marcada en una y desmarcada en otra: vale lo último que se hizo', async () => {
    const [a, b] = [await openTab(), await openTab()]
    a.mark(soul(62))
    const before = text()
    vi.setSystemTime(1_000_100)
    a.mark(dropSoul(62))
    vi.setSystemTime(1_000_110)
    unseen(before, () => b.mark((p, at) => ({ ...p, souls: { ...p.souls, 62: at } })))
    tell()
    expect(saved().souls).toEqual({ 62: 1_000_110 })

    const marked = text()
    vi.setSystemTime(1_000_200)
    a.mark((p, at) => ({ ...p, souls: { ...p.souls, 62: at } }))
    vi.setSystemTime(1_000_210)
    unseen(marked, () => b.mark(dropSoul(62)))
    tell()
    expect(saved().souls).toEqual({})
  })
})

describe('lo que otra pestaña quitó no vuelve', () => {
  it('desmarcar, restaurar una copia o borrar el progreso, habiendo visto la marca', async () => {
    const [a, b] = [await openTab(), await openTab()]
    a.mark(step('uno'))
    // Una copia que no lleva la marca ni su borrado, y la marca siguiente encima.
    b.mark((p) => ({ ...p, steps: {} }))
    b.mark(step('dos'))
    tell()
    expect(steps()).toEqual(['dos'])
  })

  it('tras un choque que ya no cambiaba nada', async () => {
    const [a, b] = [await openTab(), await openTab()]
    a.mark(step('uno'))
    vi.setSystemTime(1_000_010)
    unseen(null, () => b.mark(step('uno')))
    tell()
    b.mark((p) => ({ ...p, steps: {} }))
    tell()
    expect(steps()).toEqual([])
  })

  it('cambiar de personaje, aunque la otra pestaña no hubiera visto la marca', async () => {
    const [a, b] = [await openTab(), await openTab()]
    a.mark(step('uno'))
    unseen(null, () => {
      b.replace((p) => ({ ...p, steps: { deOtro: { done: true, at: 5 } } }))
      b.mark(step('dos'))
    })
    tell()
    expect(steps()).toEqual(['deOtro', 'dos'])
  })

  it('lo del navegador apartado al entrar', async () => {
    const [a, b] = [await openTab(), await openTab()]
    a.mark(step('uno'))
    b.stash()
    b.mark(step('dos'))
    tell()
    expect(steps()).toEqual(['dos'])
  })

  it('cerrar sesión: ni en el navegador vacío ni en lo que marque otra persona', async () => {
    const [a, b] = [await openTab(), await openTab()]
    a.mark(step('uno'))
    put(null)
    tell()
    expect(text()).toBeNull()
    b.mark(step('dos'))
    tell()
    expect(steps()).toEqual(['dos'])
  })

  it.each([
    ['con lo apartado al entrar de vuelta', { v: 1, steps: {} }],
    ['sin nada apartado', null],
  ])(
    'cerrar sesión y que marque otra persona antes de que llegue el aviso, %s',
    async (_, stash) => {
      const [a, b] = [await openTab(), await openTab()]
      bind('miembro')
      a.mark(step('delMiembro'))
      put(null)
      bind(null)
      if (stash) localStorage.setItem(GUEST_KEY, JSON.stringify(stash))
      b.restoreGuest()
      b.mark(step('invitado'))
      tell()
      expect(steps()).toEqual(['invitado'])
    },
  )

  it('cerrar sesión, y la pestaña del miembro marca antes de que llegue el aviso', async () => {
    const [a, b] = [await openTab(), await openTab()]
    a.mark(step('uno'))
    put(null)
    a.mark(step('dos'))
    unseen(text(), () => b.mark(step('tres')))
    tell()
    expect(steps()).toEqual(['dos', 'tres'])
  })

  it('una pestaña que estuvo dormida no devuelve lo suyo de antes', async () => {
    const [a, b] = [await openTab(), await openTab()]
    a.mark(step('uno'))
    vi.setSystemTime(1_000_000 + 60_000)
    unseen(null, () => b.mark(step('dos')))
    tell()
    expect(steps()).toEqual(['dos'])
  })

  it('una pestaña con la versión anterior, que no apunta quién escribe, manda como hasta ahora', async () => {
    const a = await openTab()
    a.mark(step('uno'))
    put(JSON.stringify({ v: 1, steps: { dos: { done: true, at: 1 } } }))
    tell()
    expect(steps()).toEqual(['dos'])
  })
})

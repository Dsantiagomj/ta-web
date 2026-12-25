// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import {
  OFFLINE_CHANGED_EVENT,
  OFFLINE_KEY,
  OFFLINE_SYNC_EVENT,
  type OfflineDevice,
} from '@/lib/offline/device'
import { REFRESH_MS, SHELL_PATH } from '@/lib/offline/sync'

// Cuándo se pide la lista de guías guardadas (PREM-14). /api/me ya dice si alguna cambió y con qué
// lista (`saved`), así que GET /api/guardadas solo sale si la página enseña la lista o si a este
// dispositivo le falta algo por bajar.
const apiFetch = vi.hoisted(() => vi.fn())
vi.mock('@/lib/site/api-fetch', () => ({ apiFetch }))
const copies = vi.hoisted(() => ({
  saveCopy: vi.fn(),
  pruneCopies: vi.fn(async () => {}),
  clearCopies: vi.fn(async () => {}),
}))
vi.mock('@/lib/offline/copies', () => copies)

const GUIDE = { id: 1, slug: 'un-hierro-particular', title: 'Un hierro particular' }
const premium = (key: string) => ({ plan: 'premium', saved: { key, updated: false } })

/** El dispositivo con la copia de la guía, bajada hace `age` ms con la lista «a». */
function synced(age = 0, over: Partial<OfflineDevice> = {}) {
  const at = Date.now() - age
  const device: OfflineDevice = {
    on: true,
    list: 'a',
    shell: { at, assets: [] },
    guides: { 1: { slug: GUIDE.slug, title: GUIDE.title, at, assets: [] } },
    ...over,
  }
  localStorage.setItem(OFFLINE_KEY, JSON.stringify(device))
}
const stored = () => JSON.parse(localStorage.getItem(OFFLINE_KEY)!) as OfflineDevice
/** Lo que contesta GET /api/guardadas. */
const answer = (key: string) =>
  apiFetch
    .mockReset()
    .mockResolvedValue({ ok: true, status: 200, data: { plan: 'premium', key, guides: [GUIDE] } })
/** La sincronización acaba en unas cuantas promesas seguidas, sin relojes. */
const settled = () => new Promise((done) => setTimeout(done, 20))

let start: typeof import('@/lib/offline/start')
let page: AbortController

beforeEach(async () => {
  localStorage.clear()
  answer('a')
  copies.saveCopy.mockReset().mockResolvedValue([])
  vi.stubGlobal('caches', {})
  Object.defineProperty(navigator, 'serviceWorker', {
    configurable: true,
    value: { register: vi.fn(async () => {}), getRegistrations: async () => [] },
  })
  vi.resetModules()
  // Cada prueba es una página nueva: los oyentes de la anterior se van con ella.
  page = new AbortController()
  const add = window.addEventListener.bind(window)
  vi.spyOn(window, 'addEventListener').mockImplementation((type, listener) =>
    add(type, listener as EventListener, { signal: page.signal }),
  )
  start = await import('@/lib/offline/start')
})

afterEach(() => {
  page.abort()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
  Reflect.deleteProperty(navigator, 'serviceWorker')
})

describe('startOffline', () => {
  it('la primera vez pide la lista, baja las copias y apunta con qué lista quedó al día', async () => {
    start.startOffline(premium('a'))
    await settled()
    expect(apiFetch).toHaveBeenCalledExactlyOnceWith('/api/guardadas')
    expect(copies.saveCopy.mock.calls.map(([path]) => path)).toEqual([SHELL_PATH, `/${GUIDE.slug}`])
    expect(stored().list).toBe('a')
  })

  it('al día y sin nada que enseñar, no pide la lista', async () => {
    synced()
    start.startOffline(premium('a'))
    await settled()
    expect(apiFetch).not.toHaveBeenCalled()
    expect(start.offlineSnapshot()).toBeNull()
  })

  it.each([
    ['la lista cambió en otro aparato', () => synced(), 'b'],
    ['una copia es vieja', () => synced(REFRESH_MS + 1000), 'a'],
    ['falta la página de respaldo', () => synced(0, { shell: undefined }), 'a'],
    ['el dispositivo es de antes de apuntar la lista', () => synced(0, { list: undefined }), 'a'],
  ])('la pide si %s', async (_why, prepare, key) => {
    prepare()
    answer(key)
    start.startOffline(premium(key))
    await settled()
    expect(apiFetch).toHaveBeenCalledOnce()
    expect(stored().list).toBe(key)
  })

  it('si una copia no se pudo bajar, la próxima página vuelve a intentarlo', async () => {
    copies.saveCopy.mockImplementation(async (path: string) => {
      if (path !== SHELL_PATH) throw new Error('offline copy failed: 500')
      return []
    })
    start.startOffline(premium('a'))
    await settled()
    expect(stored().list).toBeUndefined()
  })

  it('con las copias apagadas en este dispositivo no hay nada que bajar: no la pide', async () => {
    synced(0, { on: false, guides: {}, list: undefined })
    start.startOffline(premium('a'))
    await settled()
    expect(apiFetch).not.toHaveBeenCalled()
  })

  it.each([
    ['antes de arrancar', true],
    ['con todo ya arrancado', false],
  ])('una página que enseña la lista la pide una vez, %s', async (_when, before) => {
    synced()
    if (before) start.wantSavedGuides()
    start.startOffline(premium('a'))
    if (!before) start.wantSavedGuides()
    await settled()
    expect(apiFetch).toHaveBeenCalledOnce()
    expect(start.offlineSnapshot()?.saved).toEqual([GUIDE])
    // Con la lista ya aquí, otra guía de la misma visita no la pide de nuevo.
    start.wantSavedGuides()
    await settled()
    expect(apiFetch).toHaveBeenCalledOnce()
  })

  it('al guardar o quitar se pide siempre, y queda apuntada la lista nueva', async () => {
    synced()
    answer('b')
    start.startOffline(premium('a'))
    window.dispatchEvent(new Event(OFFLINE_SYNC_EVENT))
    await settled()
    expect(apiFetch).toHaveBeenCalledOnce()
    expect(stored().list).toBe('b')
  })

  it('sin Premium no pide nada y borra lo que hubiera', async () => {
    synced()
    start.startOffline({ plan: 'lapsed' })
    start.wantSavedGuides()
    await settled()
    expect(apiFetch).not.toHaveBeenCalled()
    expect(localStorage.getItem(OFFLINE_KEY)).toBeNull()
  })

  it('avisa a la página al llegar la lista', async () => {
    const heard: unknown[] = []
    const listen = (event: Event) => heard.push((event as CustomEvent).detail.saved)
    window.addEventListener(OFFLINE_CHANGED_EVENT, listen)
    start.startOffline(premium('a'))
    await settled()
    window.removeEventListener(OFFLINE_CHANGED_EVENT, listen)
    expect(heard.at(-1)).toEqual([GUIDE])
  })
})

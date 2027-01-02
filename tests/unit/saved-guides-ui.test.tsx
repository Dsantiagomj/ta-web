// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { OfflineFallback } from '@/components/offline/OfflineFallback'
import { SaveGuidePortal } from '@/components/offline/SaveGuide'
import { SavedGuidesIsland } from '@/components/offline/SavedGuidesIsland'
import { offlineUiStrings as s } from '@/components/offline/offline-strings'
import { OFFLINE_CHANGED_EVENT, OFFLINE_KEY } from '@/lib/offline/device'
import type { OfflineSnapshot } from '@/lib/offline/start'

// PREM-14 (DESIGN.md, Saved guides): «Guardar» en la cabecera de la guía, la isla de
// /guardadas y la lista de /sin-conexion. start.ts y la API de la cuenta van falsos: aquí solo
// se mira lo que se pinta con cada estado y lo que se pide al pulsar.

const state = vi.hoisted(() => ({
  snapshot: null as OfflineSnapshot | null,
  supported: true,
}))
const switchOffline = vi.hoisted(() => vi.fn(async () => {}))
const wantSavedGuides = vi.hoisted(() => vi.fn())
vi.mock('@/lib/offline/start', () => ({
  offlineSnapshot: () => state.snapshot,
  offlineSupported: () => state.supported,
  switchOffline,
  wantSavedGuides,
}))
const saveToAccount = vi.hoisted(() =>
  vi.fn(async (): Promise<'saved' | 'limit' | 'premium' | 'failed'> => 'saved'),
)
const removeFromAccount = vi.hoisted(() => vi.fn(async () => true))
const requestOfflineSync = vi.hoisted(() => vi.fn())
const markSeenInAccount = vi.hoisted(() => vi.fn(async () => true))
vi.mock('@/lib/offline/saved-api', () => ({
  saveToAccount,
  removeFromAccount,
  requestOfflineSync,
  markSeenInAccount,
}))
;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

const guide = (id: number, title: string) => ({
  id,
  slug: `guia-${id}`,
  title,
  zone: 'Bonta',
  level: 188,
  savedAt: '2026-12-17T10:00:00.000Z',
})

const copy = (id: number, title: string) => ({
  slug: `guia-${id}`,
  title,
  at: 1,
  assets: [],
})

function snapshot(overrides: Partial<OfflineSnapshot> = {}): OfflineSnapshot {
  return {
    plan: 'premium',
    saved: [],
    device: { on: true, guides: {} },
    downloading: null,
    syncing: false,
    ...overrides,
  }
}

async function publish(next: OfflineSnapshot | null) {
  state.snapshot = next
  await act(async () => {
    window.dispatchEvent(new CustomEvent(OFFLINE_CHANGED_EVENT))
  })
}

let root: Root
let host: HTMLElement

async function render(node: React.ReactNode) {
  host = document.createElement('div')
  document.body.append(host)
  root = createRoot(host)
  await act(async () => root.render(node))
}

const button = (text: string) =>
  [...document.querySelectorAll<HTMLButtonElement>('button')].find((b) =>
    b.textContent?.includes(text),
  )
const toast = () => document.querySelector('.toast')?.textContent

beforeEach(() => {
  state.snapshot = null
  state.supported = true
  vi.clearAllMocks()
  saveToAccount.mockResolvedValue('saved')
  removeFromAccount.mockResolvedValue(true)
  markSeenInAccount.mockResolvedValue(true)
})

afterEach(() => {
  act(() => root.unmount())
  document.body.innerHTML = ''
  window.localStorage.clear()
})

describe('Guardar en la cabecera de la guía', () => {
  function slot(id = 7) {
    const element = document.createElement('span')
    element.dataset.saveGuide = String(id)
    document.body.append(element)
    return element
  }

  it('gratis: el botón abre el candado con «Ver Premium», y Escape lo cierra', async () => {
    const target = slot()
    await render(<SaveGuidePortal slot={target} plan="free" />)
    const save = target.querySelector<HTMLButtonElement>('.sv-btn')!
    expect(save.hasAttribute('data-locked')).toBe(true)
    const pop = target.querySelector<HTMLElement>('.sv-pop')!
    expect(pop.hidden).toBe(true)

    await act(async () => save.click())
    expect(pop.hidden).toBe(false)
    expect(save.getAttribute('aria-expanded')).toBe('true')
    expect(pop.textContent).toContain(s.save.lock)
    expect(pop.querySelector('a')?.getAttribute('href')).toBe('/premium')

    await act(async () => {
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
    })
    expect(pop.hidden).toBe(true)
    expect(document.activeElement).toBe(save)
    expect(saveToAccount).not.toHaveBeenCalled()
  })

  it('con el Premium terminado también es el candado, aunque /api/me dijera Premium', async () => {
    state.snapshot = snapshot({ plan: 'lapsed' })
    const target = slot()
    await render(<SaveGuidePortal slot={target} plan="premium" />)
    expect(target.querySelector('.sv-btn')?.hasAttribute('data-locked')).toBe(true)
  })

  it('Premium: sin la lista aún no pinta nada; con ella, «Guardar» la guarda en la cuenta', async () => {
    const target = slot(7)
    await render(<SaveGuidePortal slot={target} plan="premium" />)
    expect(target.querySelector('.sv-btn')).toBeNull()

    await publish(snapshot({ saved: [guide(3, 'Otra')] }))
    const save = target.querySelector<HTMLButtonElement>('.sv-btn')!
    expect(save.textContent).toBe(s.save.save)
    expect(save.getAttribute('aria-pressed')).toBe('false')

    await act(async () => save.click())
    expect(saveToAccount).toHaveBeenCalledWith(7)
    expect(requestOfflineSync).toHaveBeenCalledTimes(1)
    expect(toast()).toBe(s.toast.saved)
    // Guardada, y la copia aún bajando: «Guardando…» hasta que llegue al dispositivo.
    await publish(snapshot({ saved: [guide(3, 'Otra'), guide(7, 'Esta')], syncing: true }))
    expect(save.textContent).toBe(s.save.saving)

    await publish(
      snapshot({
        saved: [guide(3, 'Otra'), guide(7, 'Esta')],
        device: { on: true, guides: { '7': copy(7, 'Esta') } },
      }),
    )
    expect(save.textContent).toBe(s.save.saved)
    expect(save.getAttribute('aria-pressed')).toBe('true')
    expect(target.querySelector('.sv-state')?.textContent).toBe(s.save.ready)
  })

  it('Premium con la guía guardada: pulsar la quita de la cuenta', async () => {
    state.snapshot = snapshot({
      saved: [guide(7, 'Esta')],
      device: { on: true, guides: { '7': copy(7, 'Esta') } },
    })
    const target = slot(7)
    await render(<SaveGuidePortal slot={target} plan="premium" />)
    const save = target.querySelector<HTMLButtonElement>('.sv-btn')!
    expect(save.textContent).toBe(s.save.saved)

    await act(async () => save.click())
    expect(removeFromAccount).toHaveBeenCalledWith(7)
    expect(save.textContent).toBe(s.save.save)
    expect(target.querySelector('.sv-state')).toBeNull()
    expect(toast()).toBe(s.toast.removed)
  })

  it('el máximo de la cuenta o un fallo lo dicen y la guía sigue sin guardar', async () => {
    state.snapshot = snapshot()
    const target = slot(7)
    await render(<SaveGuidePortal slot={target} plan="premium" />)
    const save = target.querySelector<HTMLButtonElement>('.sv-btn')!

    saveToAccount.mockResolvedValueOnce('limit')
    await act(async () => save.click())
    expect(toast()).toBe(s.toast.limit)
    expect(save.getAttribute('aria-pressed')).toBe('false')

    saveToAccount.mockResolvedValueOnce('failed')
    await act(async () => save.click())
    expect(toast()).toBe(s.toast.failed)
    expect(save.getAttribute('aria-pressed')).toBe('false')
  })

  it('con el dispositivo apagado, guardar solo la guarda en la cuenta', async () => {
    state.snapshot = snapshot({ device: { on: false, guides: {} } })
    const target = slot(7)
    await render(<SaveGuidePortal slot={target} plan="premium" />)
    await act(async () => target.querySelector<HTMLButtonElement>('.sv-btn')!.click())
    expect(toast()).toBe(s.toast.savedOnline)
  })

  it('una guía guardada que Torre actualizó: la nota con la fecha y «Qué cambió», y cuenta como vista', async () => {
    const target = slot(7)
    await render(<SaveGuidePortal slot={target} plan="premium" />)
    const updated = {
      ...guide(7, 'Esta'),
      updatedAt: '2026-12-17T15:00:00.000Z',
      updated: true,
      changeNote: 'Nueva ruta para el paso 4.',
    }
    await publish(snapshot({ saved: [updated] }))
    const note = target.querySelector<HTMLElement>('.sv-upd')!
    expect(note.getAttribute('role')).toBe('note')
    expect(note.textContent).toContain(`${s.alert.lead} 17 de diciembre de 2026${s.alert.tail}`)
    expect(note.querySelector('time')?.getAttribute('datetime')).toBe('2026-12-17')
    expect(note.querySelector('.sv-upd__what')?.textContent).toBe(
      `${s.alert.what} Nueva ruta para el paso 4.`,
    )
    expect(markSeenInAccount).toHaveBeenCalledWith(7)
    expect(requestOfflineSync).toHaveBeenCalledTimes(1)

    // La lista nueva ya no la trae como actualizada: la nota sigue toda la visita.
    await publish(snapshot({ saved: [{ ...updated, updated: false, changeNote: null }] }))
    expect(target.querySelector('.sv-upd')).not.toBeNull()
    expect(markSeenInAccount).toHaveBeenCalledTimes(1)
  })

  it('sin «Qué cambió», solo la fecha; si marcarla falla, no se pide sincronizar', async () => {
    markSeenInAccount.mockResolvedValue(false)
    const target = slot(7)
    state.snapshot = snapshot({
      saved: [{ ...guide(7, 'Esta'), updatedAt: '2026-12-17T15:00:00.000Z', updated: true }],
    })
    await render(<SaveGuidePortal slot={target} plan="premium" />)
    expect(target.querySelector('.sv-upd')).not.toBeNull()
    expect(target.querySelector('.sv-upd__what')).toBeNull()
    expect(markSeenInAccount).toHaveBeenCalledWith(7)
    expect(requestOfflineSync).not.toHaveBeenCalled()
  })

  it('sin actualización desde la última visita no hay nota ni se marca nada', async () => {
    const target = slot(7)
    state.snapshot = snapshot({
      saved: [{ ...guide(7, 'Esta'), updatedAt: '2026-12-01T15:00:00.000Z', updated: false }],
    })
    await render(<SaveGuidePortal slot={target} plan="premium" />)
    expect(target.querySelector('.sv-btn')).not.toBeNull()
    expect(target.querySelector('.sv-upd')).toBeNull()
    expect(markSeenInAccount).not.toHaveBeenCalled()
  })

  it('un hueco sin un id válido no pinta nada', async () => {
    const target = document.createElement('span')
    target.dataset.saveGuide = 'abc'
    document.body.append(target)
    await render(<SaveGuidePortal slot={target} plan="premium" />)
    expect(target.childElementCount).toBe(0)
  })
})

describe('la isla de /guardadas', () => {
  it('mientras llega la lista dice que carga; si la sincronización termina sin ella, que falló', async () => {
    await render(<SavedGuidesIsland />)
    expect(document.querySelector('[role="status"].mb-muted')?.textContent).toBe(s.page.loading)
    await publish(snapshot({ saved: null, syncing: false }))
    expect(document.querySelector('[role="status"].mb-muted')?.textContent).toBe(s.page.loadFailed)
  })

  it('sin guías, el estado vacío', async () => {
    state.snapshot = snapshot({ saved: [] })
    await render(<SavedGuidesIsland />)
    expect(document.querySelector('.mb-note')?.textContent).toBe(s.page.empty)
  })

  it('cada guía con su enlace, su subtítulo y el estado de su copia', async () => {
    state.snapshot = snapshot({
      saved: [guide(1, 'Tranquilidad'), guide(2, 'Un hierro particular')],
      device: { on: true, guides: { '1': copy(1, 'Tranquilidad') } },
      downloading: 2,
      syncing: true,
    })
    await render(<SavedGuidesIsland />)
    const rows = [...document.querySelectorAll('.mb-line')]
    expect(rows.map((row) => row.querySelector('a')?.getAttribute('href'))).toEqual([
      '/guia-1',
      '/guia-2',
    ])
    expect(rows[0]!.querySelector('.mb-line__main span')?.textContent).toBe(
      'Misión de Bonta - Nivel 188',
    )
    expect(rows.map((row) => row.querySelector('.mb-tag')?.textContent)).toEqual([
      s.page.offline,
      s.page.downloading,
    ])
  })

  it('las que Torre actualizó suben primero con «Actualizada»', async () => {
    state.snapshot = snapshot({
      saved: [
        guide(1, 'Tranquilidad'),
        { ...guide(2, 'Un hierro particular'), updated: true },
        guide(3, 'Otra'),
      ],
    })
    await render(<SavedGuidesIsland />)
    const rows = [...document.querySelectorAll('.mb-line')]
    expect(rows.map((row) => row.querySelector('a')?.textContent)).toEqual([
      'Un hierro particular',
      'Tranquilidad',
      'Otra',
    ])
    expect(rows.map((row) => row.querySelector('.sv-tag--upd')?.textContent ?? null)).toEqual([
      s.alert.tag,
      null,
      null,
    ])
  })

  it('con el dispositivo apagado, todas son solo con conexión', async () => {
    state.snapshot = snapshot({
      saved: [guide(1, 'Tranquilidad')],
      device: { on: false, guides: {} },
    })
    await render(<SavedGuidesIsland />)
    expect(document.querySelector('.mb-tag')?.textContent).toBe(s.page.onlineOnly)
    expect(document.querySelector('[role="switch"]')?.getAttribute('aria-checked')).toBe('false')
  })

  it('el interruptor apaga y enciende las copias de este dispositivo', async () => {
    state.snapshot = snapshot({ saved: [] })
    await render(<SavedGuidesIsland />)
    const toggle = document.querySelector<HTMLButtonElement>('[role="switch"]')!
    expect(toggle.getAttribute('aria-checked')).toBe('true')

    await act(async () => toggle.click())
    expect(switchOffline).toHaveBeenLastCalledWith(false)
    expect(toast()).toBe(s.toast.deviceOff)

    await publish(snapshot({ saved: [], device: { on: false, guides: {} } }))
    await act(async () => toggle.click())
    expect(switchOffline).toHaveBeenLastCalledWith(true)
    expect(toast()).toBe(s.toast.deviceOn)
  })

  it('«Quitar» la saca de la lista y pide sincronizar; si falla, sigue allí', async () => {
    state.snapshot = snapshot({ saved: [guide(1, 'Tranquilidad'), guide(2, 'Otra')] })
    await render(<SavedGuidesIsland />)
    const remove = document.querySelector<HTMLButtonElement>(
      `button[aria-label="${s.page.removeLabel('Tranquilidad')}"]`,
    )!

    removeFromAccount.mockResolvedValueOnce(false)
    await act(async () => remove.click())
    expect(toast()).toBe(s.toast.removeFailed)
    expect(document.querySelectorAll('.mb-line')).toHaveLength(2)
    expect(requestOfflineSync).not.toHaveBeenCalled()

    await act(async () => remove.click())
    expect(removeFromAccount).toHaveBeenLastCalledWith(1)
    expect(document.querySelectorAll('.mb-line')).toHaveLength(1)
    expect(toast()).toBe(s.toast.removed)
    expect(requestOfflineSync).toHaveBeenCalledTimes(1)
  })

  it('un navegador sin service worker lo dice y no enseña el interruptor', async () => {
    state.supported = false
    state.snapshot = snapshot({ saved: [guide(1, 'Tranquilidad')] })
    await render(<SavedGuidesIsland />)
    expect(document.querySelector('[role="switch"]')).toBeNull()
    expect(document.querySelector('.sv-hint')?.textContent).toBe(s.page.unsupported)
    expect(document.querySelector('.mb-tag')?.textContent).toBe(s.page.onlineOnly)
  })
})

describe('la lista de /sin-conexion', () => {
  it('enseña las copias de este dispositivo por título, y «Volver a intentarlo»', async () => {
    window.localStorage.setItem(
      OFFLINE_KEY,
      JSON.stringify({
        on: true,
        guides: { '2': copy(2, 'Tranquilidad'), '1': copy(1, 'Bajo la lluvia') },
      }),
    )
    await render(<OfflineFallback />)
    expect(
      [...document.querySelectorAll('li a')].map((a) => [a.textContent, a.getAttribute('href')]),
    ).toEqual([
      ['Bajo la lluvia', '/guia-1'],
      ['Tranquilidad', '/guia-2'],
    ])
    expect(button(s.fallback.retry)).toBeDefined()
  })

  it('sin copias, explica cómo guardar', async () => {
    await render(<OfflineFallback />)
    expect(document.querySelector('ul')).toBeNull()
    expect(document.body.textContent).toContain(s.fallback.empty)
  })

  it('cuando la red vuelve lo dice y ofrece abrir la página; si se va otra vez, también', async () => {
    await render(<OfflineFallback />)
    const title = () => document.querySelector('[aria-live="polite"] h1')?.textContent
    expect(title()).toBe(s.fallback.title)
    await act(async () => void window.dispatchEvent(new Event('online')))
    expect(title()).toBe(s.fallback.backTitle)
    expect(document.querySelector('[data-back]')).not.toBeNull()
    expect(button(s.fallback.open)).toBeDefined()
    expect(button(s.fallback.retry)).toBeUndefined()
    await act(async () => void window.dispatchEvent(new Event('offline')))
    expect(title()).toBe(s.fallback.title)
    expect(document.querySelector('[data-back]')).toBeNull()
  })
})

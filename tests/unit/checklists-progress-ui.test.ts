// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it } from 'vitest'

import {
  lastWindow,
  paintProgress,
  startProgress,
} from '@/components/checklists/windows/progress-ui'
import type { PosterProgressModel } from '@/lib/checklists/poster-progress'
import { emptyProgress, PROGRESS_KEY, type Progress } from '@/lib/checklists/progress/store'

// El progreso en los ventanales de /checklists, sobre el HTML del servidor: por dónde vas en cada
// una, del progreso del navegador. Abrirlas se prueba en checklists-windows-ui.test.ts.

const models: PosterProgressModel[] = [
  {
    kind: 'steps',
    slug: 'checklist-nebuloso',
    id: 7,
    steps: [
      ['a', [[10, 'mandatory']]],
      ['b', [[20, 'mandatory']]],
    ],
    weights: [
      [100, [100]],
      [300, [300]],
    ],
    objectives: { 10: 1, 20: 1 },
    prereqs: {},
    anyOf: [],
    completedBy: [],
    labels: ['La llegada', 'El regreso'],
  },
  { kind: 'souls', slug: 'lista-ocre', souls: [1, 2, 3, 4] },
]

const windowHtml = (slug: string, checklist: string) => `
  <li data-window="${slug}" data-checklist="${checklist}">
    <span data-poster-progress="${slug}" hidden="">
      <span data-at=""></span><b data-poster-pct=""></b><span data-go=""></span>
    </span>
    <small data-short-pct="${slug}" hidden=""></small>
  </li>`
const html = `<ul>${windowHtml('checklist-nebuloso', '7')}${windowHtml('lista-ocre', 'souls')}</ul>`

function storage(progress: Progress | null) {
  const store = new Map<string, string>()
  if (progress) store.set(PROGRESS_KEY, JSON.stringify(progress))
  return {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, value: string) => void store.set(key, value),
  }
}

let stop: (() => void) | undefined
beforeEach(() => {
  document.body.innerHTML = html
})
afterEach(() => {
  stop?.()
  stop = undefined
})

const ring = (slug: string) =>
  document.querySelector<HTMLElement>(`[data-poster-progress="${slug}"]`)!

const text = (slug: string, selector: string) =>
  ring(slug).closest('li')!.querySelector(selector)!.textContent
const going = (slug: string) => ring(slug).closest('li')!.dataset.going

describe('por dónde vas en cada ventana', () => {
  it('con progreso, el paso que toca con su nombre y el porcentaje, como en su página', () => {
    const progress = { ...emptyProgress(), steps: { a: { done: true, at: 1 } }, souls: { 1: 1 } }
    paintProgress(document, models, storage(progress))
    const slug = 'checklist-nebuloso'
    expect(ring(slug).hidden).toBe(false)
    expect(going(slug)).toBe('doing')
    expect(text(slug, '[data-at]')).toBe('Vas por el paso 2: El regreso')
    expect(text(slug, '[data-poster-pct]')).toBe('25 %')
    expect(text(slug, '[data-short-pct]')).toBe('25 %')
    expect(text(slug, '[data-go]')).toBe('Seguir en el paso 2')
    expect(ring(slug).style.getPropertyValue('--ratio')).toBe('0.25')
    expect(text('lista-ocre', '[data-at]')).toBe('Tienes 1 de 4 almas')
    expect(text('lista-ocre', '[data-go]')).toBe('Seguir con las almas')
  })

  it('terminada, lo dice y deja abrirla', () => {
    const progress = { ...emptyProgress(), souls: { 1: 1, 2: 1, 3: 1, 4: 1 } }
    paintProgress(document, models, storage(progress))
    expect(going('lista-ocre')).toBe('done')
    expect(text('lista-ocre', '[data-at]')).toBe('La terminaste.')
    expect(text('lista-ocre', '[data-poster-pct]')).toBe('100 %')
    expect(text('lista-ocre', '[data-go]')).toBe('Abrir la checklist')
  })

  it('sin nada marcado, nada: ni un 0 %', () => {
    paintProgress(document, models, storage(emptyProgress()))
    for (const slug of ['checklist-nebuloso', 'lista-ocre']) {
      expect(ring(slug).hidden).toBe(true)
      expect(going(slug)).toBeUndefined()
    }
  })

  it('sin localStorage (modo privado estricto), nada y sin errores', () => {
    const blocked = {
      getItem: () => {
        throw new Error('SecurityError')
      },
      setItem: () => {},
    }
    paintProgress(document, models, blocked)
    expect(ring('checklist-nebuloso').hidden).toBe(true)
    expect(lastWindow(document, blocked)).toBeUndefined()
  })
})

describe('la última que marcaste', () => {
  const quest = (at: number, c?: number) => ({ o: 'done' as const, at, ...(c && { by: { c } }) })
  const last = (progress: Partial<Progress>) =>
    lastWindow(document, storage({ ...emptyProgress(), ...progress }))

  it('es la de la marca más reciente, de misión o de alma', () => {
    expect(last({ quests: { 10: quest(5, 7) }, souls: { 1: 3 } })).toBe('checklist-nebuloso')
    expect(last({ quests: { 10: quest(5, 7) }, souls: { 1: 9 } })).toBe('lista-ocre')
  })

  it('sin Premium, la que dice su clave', () => {
    expect(last({ quests: { '7:10': quest(5) }, souls: { 1: 3 } })).toBe('checklist-nebuloso')
  })

  it('ninguna sin marcas, con una de su guía o de una que no está en el índice', () => {
    expect(last({})).toBeUndefined()
    expect(last({ quests: { 10: quest(5) } })).toBeUndefined()
    expect(last({ quests: { 10: quest(5, 99) } })).toBeUndefined()
  })
})

describe('el porcentaje al volver o cambiar en otra pestaña', () => {
  const marked = (steps: string[]) => ({
    ...emptyProgress(),
    steps: Object.fromEntries(steps.map((id) => [id, { done: true, at: 1 }])),
  })

  it('pide los modelos una sola vez, y solo cuando arranca', async () => {
    let calls = 0
    const store = storage(marked(['a']))
    stop = startProgress(document, {
      storage: store,
      loadModels: async () => {
        calls += 1
        return models
      },
    })
    await expect.poll(() => ring('checklist-nebuloso').hidden).toBe(false)
    window.dispatchEvent(new StorageEvent('storage', { key: PROGRESS_KEY }))
    await Promise.resolve()
    expect(calls).toBe(1)
  })

  it('vuelve a pintarlo cuando otra pestaña cambia el progreso', async () => {
    const store = storage(marked(['a']))
    stop = startProgress(document, {
      storage: store,
      loadModels: async () => models,
    })
    const pct = () => ring('checklist-nebuloso').querySelector('[data-poster-pct]')!.textContent
    await expect.poll(pct).toBe('25 %')
    store.setItem(PROGRESS_KEY, JSON.stringify(marked(['a', 'b'])))
    window.dispatchEvent(new StorageEvent('storage', { key: PROGRESS_KEY }))
    await expect.poll(pct).toBe('100 %')
    // Otra clave no cambia nada.
    store.setItem(PROGRESS_KEY, JSON.stringify(emptyProgress()))
    window.dispatchEvent(new StorageEvent('storage', { key: 'otra' }))
    await Promise.resolve()
    expect(pct()).toBe('100 %')
  })

  it('al volver con atrás (bfcache) lo vuelve a leer; sin nada marcado, se esconde', async () => {
    const store = storage(marked(['a']))
    stop = startProgress(document, {
      storage: store,
      loadModels: async () => models,
    })
    await expect.poll(() => ring('checklist-nebuloso').hidden).toBe(false)
    store.setItem(PROGRESS_KEY, JSON.stringify(emptyProgress()))
    window.dispatchEvent(Object.assign(new Event('pageshow'), { persisted: true }))
    await expect.poll(() => ring('checklist-nebuloso').hidden).toBe(true)
  })

  it('al pararlo deja de escuchar', async () => {
    const store = storage(marked(['a']))
    stop = startProgress(document, {
      storage: store,
      loadModels: async () => models,
    })
    await expect.poll(() => ring('checklist-nebuloso').hidden).toBe(false)
    stop()
    stop = undefined
    store.setItem(PROGRESS_KEY, JSON.stringify(emptyProgress()))
    window.dispatchEvent(new StorageEvent('storage', { key: PROGRESS_KEY }))
    await Promise.resolve()
    expect(ring('checklist-nebuloso').hidden).toBe(false)
  })
})

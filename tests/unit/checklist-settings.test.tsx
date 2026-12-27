// @vitest-environment happy-dom
import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { ChecklistTabs } from '@/components/checklist/ChecklistTabs'
import { StepDetail } from '@/components/checklist/StepDetail'
import { StepList } from '@/components/checklist/StepList'
import { StepPlaceholder } from '@/components/checklist/StepPlaceholder'
import { startChecklist } from '@/components/checklist/checklist-ui'
import { earlySettingsScript } from '@/components/checklist/early-settings'
import { checklistSettings, onSettingsChange, setSettings } from '@/components/checklist/settings'
import { CHECKLIST_SETTINGS_KEY } from '@/lib/browser-storage/keys'
import type { ChecklistIslandData, ChecklistView, StepView } from '@/lib/checklists/page'
import { PROGRESS_KEY } from '@/lib/checklists/progress/store'

// Los ajustes de las checklists (DESIGN.md, Checklist settings): los mismos para todas y guardados en
// el navegador. Los del paso abierto están en checklist-step-settings.test.tsx.

const steps = [1, 2, 3, 4].map((n): StepView => ({
  stepId: `id-${n}`,
  n,
  label: `Paso número ${n}`,
  segments: [],
  hasStop: false,
  hasResolve: false,
  closes: [],
  closedBy: null,
  updates: [],
  resumedIn: [],
  quests: [{ dofusId: n * 10, name: `Misión ${n}`, kind: 'mandatory' }],
  needs: [],
  bosses: [],
  note: null,
  search: `mision ${n}`,
}))
const data = {
  slug: 'checklist-x',
  version: '1',
  stamp: 'sello',
  steps: steps.map((one) => [one.stepId, null, [[one.n * 10, 'mandatory']]]),
  weights: steps.map(() => [1, [1]]),
  closes: [],
  optionalDoneBy: [],
  prerequisites: [],
  compositeKeys: [],
  anyOf: [],
  completedBy: [],
  objectives: {},
  prereqs: {},
  parents: {},
  checklists: {},
  legacyIds: {},
  names: {},
  items: [],
  checklistId: 9,
} as unknown as ChecklistIslandData
const view = {
  prerequisites: { shown: true, count: 2 },
  totalsCount: 0,
} as unknown as ChecklistView

const html = document.documentElement
const q = <T extends HTMLElement = HTMLElement>(selector: string) =>
  document.querySelector<T>(selector)
const save = (settings: object) =>
  localStorage.setItem(CHECKLIST_SETTINGS_KEY, JSON.stringify(settings))
const stored = () => JSON.parse(localStorage.getItem(CHECKLIST_SETTINGS_KEY) ?? 'null')
/** Con los pasos dados hechos, como los guarda la checklist. */
const done = (...ns: number[]) =>
  localStorage.setItem(
    PROGRESS_KEY,
    JSON.stringify({
      v: 1,
      quests: Object.fromEntries(ns.map((n) => [n * 10, { o: 'done', at: 1 }])),
      steps: Object.fromEntries(ns.map((n) => [`id-${n}`, { done: true, at: 1 }])),
      prereqs: {},
      owned: {},
      souls: {},
      migrated: {},
    }),
  )
const wide = (matches: boolean) =>
  vi.stubGlobal(
    'matchMedia',
    vi.fn((query: string) => ({
      matches: query.includes('reduced-motion') || matches,
      addEventListener() {},
      removeEventListener() {},
    })),
  )

const page = () => {
  document.body.innerHTML = renderToStaticMarkup(
    <main className="ck">
      <ChecklistTabs view={view} />
      <section className="ck-panel" id="ck-p-diario" data-panel="diario">
        <StepList steps={steps} slug="checklist-x" />
        <div className="ck-detail" data-ck-pane>
          {steps.map((one) => (
            <StepDetail key={one.n} step={one} last={4} />
          ))}
          <StepPlaceholder />
        </div>
      </section>
      <section className="ck-panel" id="ck-p-pre" data-panel="pre" />
    </main>,
  ).concat('<dialog class="ck-sheet" data-ck-sheet></dialog>')
}

const open = () => [...document.querySelectorAll<HTMLElement>('[data-open]')].map((el) => el.id)
const shown = () =>
  [...document.querySelectorAll<HTMLElement>('.ck-row:not([hidden])')].map((row) =>
    Number(row.dataset.n),
  )
const pressed = () => q('[data-ck-f][aria-pressed="true"]')?.dataset.ckF
const complete = (n: number) => q(`[data-complete="${n}"]`)!.click()
const pickRow = (n: number) => q(`.ck-row[data-n="${n}"] a`)!.click()

let stop: (() => void) | undefined
const start = async () => {
  stop = startChecklist(() => data)
  await vi.dynamicImportSettled()
}

beforeEach(() => {
  localStorage.clear()
  wide(true)
  Element.prototype.scrollIntoView = vi.fn()
  page()
})
afterEach(() => {
  vi.restoreAllMocks()
  stop?.()
  stop = undefined
  // Lo guardado de una prueba no queda en la memoria de la siguiente.
  localStorage.clear()
  window.dispatchEvent(new StorageEvent('storage', { key: null }))
  history.replaceState(null, '', '/')
  for (const name of ['data-ck-list', 'data-ck-size', 'data-ck-opens-next'])
    html.removeAttribute(name)
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

describe('lo guardado', () => {
  it('sin nada guardado, o con algo que no se entiende, valen los de fábrica', () => {
    const defaults = { open: 'next', after: 'next', done: 'show', list: 'full', size: '2' }
    expect(checklistSettings()).toMatchObject(defaults)
    save({ open: 'x', list: 'compact', otro: 1 })
    expect(checklistSettings()).toMatchObject({ ...defaults, list: 'compact' })
    localStorage.setItem(CHECKLIST_SETTINGS_KEY, '{roto')
    expect(checklistSettings()).toMatchObject(defaults)
  })

  it('un cambio se guarda y dice qué cambió; lo mismo otra vez, nada', () => {
    const listener = vi.fn()
    const off = onSettingsChange(listener)
    setSettings({ list: 'compact' })
    expect(stored()).toMatchObject({ list: 'compact', open: 'next' })
    expect(listener).toHaveBeenCalledExactlyOnceWith(['list'])
    setSettings({ list: 'compact' })
    expect(listener).toHaveBeenCalledOnce()
    off()
  })

  it('lo que cambia otra pestaña llega a esta', () => {
    const listener = vi.fn()
    const off = onSettingsChange(listener)
    save({ size: '3' })
    window.dispatchEvent(new StorageEvent('storage', { key: CHECKLIST_SETTINGS_KEY }))
    expect(listener).toHaveBeenCalledExactlyOnceWith(['size'])
    off()
  })

  it('si el navegador no deja guardar, el cambio vale mientras la página esté abierta', () => {
    const off = onSettingsChange(() => {})
    const full = vi.spyOn(localStorage, 'setItem').mockImplementation(() => {
      throw new DOMException('no', 'QuotaExceededError')
    })
    setSettings({ size: '3' })
    full.mockRestore()
    expect(checklistSettings().size).toBe('3')
    expect(stored()).toBeNull()
    // Al siguiente cambio que sí cabe, se guarda también aquel.
    setSettings({ list: 'compact' })
    expect(stored()).toMatchObject({ size: '3', list: 'compact' })
    off()
  })
})

describe('antes del primer pintado', () => {
  const run = () => new Function(earlySettingsScript('id-1'))()
  const marks = () => [
    html.dataset.ckList,
    html.dataset.ckSize,
    html.hasAttribute('data-ck-opens-next'),
  ]

  it('sin ajustes ni progreso no marca nada', () => {
    run()
    expect(marks()).toEqual([undefined, undefined, false])
  })

  it('marca la lista compacta y el tamaño', () => {
    save({ list: 'compact', size: '3' })
    run()
    expect(marks()).toEqual(['compact', '3', false])
  })

  it('con el paso 1 hecho espera al siguiente en vez de enseñar el 1', () => {
    done(1)
    run()
    expect(marks()).toEqual([undefined, undefined, true])
  })

  it('no lo espera si se escogió el paso 1, ni si la dirección pide un paso', () => {
    done(1)
    save({ open: 'first' })
    run()
    expect(html.hasAttribute('data-ck-opens-next')).toBe(false)
    save({})
    history.replaceState(null, '', '/checklist-x#paso-3')
    run()
    expect(html.hasAttribute('data-ck-opens-next')).toBe(false)
  })

  it('con el almacenamiento bloqueado o roto no lanza', () => {
    localStorage.setItem(PROGRESS_KEY, '{roto')
    localStorage.setItem(CHECKLIST_SETTINGS_KEY, '7')
    expect(run).not.toThrow()
    vi.spyOn(window, 'localStorage', 'get').mockImplementation(() => {
      throw new DOMException('no', 'SecurityError')
    })
    expect(run).not.toThrow()
    expect(marks()).toEqual([undefined, undefined, false])
  })
})

describe('al abrirla', () => {
  it('va al siguiente paso, con su fila elegida y sin tocar la dirección', async () => {
    done(1, 2)
    await start()
    expect(open()).toEqual(['paso-3'])
    expect(q('.ck-row[aria-current="true"]')?.dataset.n).toBe('3')
    expect(location.hash).toBe('')
  })

  it('mientras llega el progreso enseña el esqueleto, no el paso 1', () => {
    done(1)
    stop = startChecklist(() => data)
    expect(q('[data-ck-placeholder]')?.hasAttribute('data-open')).toBe(true)
    expect(open()).not.toContain('paso-1')
  })

  it('sin progreso, o con todo hecho, abre el paso 1', async () => {
    await start()
    expect(open()).toEqual(['paso-1'])
    stop!()
    page()
    done(1, 2, 3, 4)
    await start()
    expect(open()).toEqual(['paso-1'])
  })

  it('con «El paso 1» abre el 1 aunque haya progreso', async () => {
    done(1, 2)
    save({ open: 'first' })
    await start()
    expect(open()).toEqual(['paso-1'])
  })

  it('un enlace a un paso manda', async () => {
    done(1, 2)
    history.replaceState(null, '', '/checklist-x#paso-2')
    await start()
    expect(open()).toEqual(['paso-2'])
  })

  it('con una pestaña en la dirección, el Diario espera detrás en el siguiente', async () => {
    done(1, 2)
    history.replaceState(null, '', '/checklist-x#ck-p-pre')
    await start()
    expect(q('[data-tab="pre"]')?.getAttribute('aria-selected')).toBe('true')
    expect(q('.ck-row[aria-current="true"]')?.dataset.n).toBe('3')
  })

  it('el paso que se eligió antes de que llegara el progreso se queda', async () => {
    done(1, 2)
    stop = startChecklist(() => data)
    pickRow(4)
    await vi.dynamicImportSettled()
    expect(open()).toEqual(['paso-4'])
  })

  it('en el móvil lleva la lista hasta él y no abre la hoja', async () => {
    wide(false)
    done(1, 2)
    await start()
    expect(q<HTMLDialogElement>('[data-ck-sheet]')!.open).toBe(false)
    const calls = vi.mocked(Element.prototype.scrollIntoView).mock
    expect(calls.contexts.map((row) => (row as HTMLElement).dataset.n)).toEqual(['3'])
  })

  it('en el móvil, si ya se bajó la página, no la mueve', async () => {
    wide(false)
    done(1, 2)
    vi.spyOn(window, 'scrollY', 'get').mockReturnValue(300)
    await start()
    expect(Element.prototype.scrollIntoView).not.toHaveBeenCalled()
  })
})

describe('al completar un paso', () => {
  it('abre el siguiente; con «Quedarme», no se mueve', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
    await start()
    complete(1)
    vi.advanceTimersByTime(300)
    expect(open()).toEqual(['paso-2'])
    setSettings({ after: 'stay' })
    complete(2)
    vi.advanceTimersByTime(300)
    expect(open()).toEqual(['paso-2'])
    expect(q('[data-complete="2"]')?.getAttribute('aria-pressed')).toBe('true')
  })
})

describe('los pasos hechos', () => {
  it('ocultos, la lista empieza en «Pendientes»', async () => {
    done(1, 2)
    save({ done: 'hide' })
    await start()
    expect(pressed()).toBe('todo')
    expect(shown()).toEqual([3, 4])
  })

  it('ocultos, tampoco salen si la dirección ya pide un paso', async () => {
    done(1, 2)
    save({ done: 'hide' })
    history.replaceState(null, '', '/checklist-x#paso-4')
    await start()
    expect(open()).toEqual(['paso-4'])
    expect(pressed()).toBe('todo')
    expect(shown()).toEqual([3, 4])
  })

  it('ocultos, al abrirla en el paso 1 solo se ve el que se está leyendo', async () => {
    done(1, 2)
    save({ done: 'hide', open: 'first' })
    await start()
    expect(shown()).toEqual([1, 3, 4])
  })

  it('ocultos, tampoco salen en el móvil', async () => {
    wide(false)
    done(1, 2)
    save({ done: 'hide' })
    await start()
    expect(shown()).toEqual([3, 4])
  })

  it('ocultos, tampoco salen si se eligió un paso antes de que llegara el progreso', async () => {
    done(1, 2)
    save({ done: 'hide' })
    stop = startChecklist(() => data)
    pickRow(4)
    await vi.dynamicImportSettled()
    expect(shown()).toEqual([3, 4])
  })

  it('«Pendientes» y «Todos» son el ajuste; «Hechos», solo un momento', async () => {
    done(1)
    await start()
    q('[data-ck-f="todo"]')!.click()
    expect(stored()).toMatchObject({ done: 'hide' })
    q('[data-ck-f="done"]')!.click()
    expect(pressed()).toBe('done')
    expect(shown()).toEqual([1])
    expect(stored()).toMatchObject({ done: 'hide' })
    q('[data-ck-f="todo"]')!.click()
    expect(shown()).toEqual([2, 3, 4])
    q('[data-ck-f="all"]')!.click()
    expect(stored()).toMatchObject({ done: 'show' })
    expect(shown()).toEqual([1, 2, 3, 4])
  })

  it('el ajuste cambia el filtro', async () => {
    done(1)
    await start()
    setSettings({ done: 'hide' })
    expect(pressed()).toBe('todo')
    setSettings({ done: 'show' })
    expect(pressed()).toBe('all')
  })

  it('el que se está leyendo no desaparece hasta abrir otro', async () => {
    save({ done: 'hide', after: 'stay' })
    await start()
    complete(1)
    expect(shown()).toEqual([1, 2, 3, 4])
    pickRow(2)
    expect(shown()).toEqual([2, 3, 4])
  })
})

describe('la lista y el tamaño', () => {
  it('van en <html>, donde los ve también la hoja del móvil, y se quitan al salir', async () => {
    save({ list: 'compact' })
    await start()
    expect(html.dataset.ckList).toBe('compact')
    expect(html.dataset.ckSize).toBeUndefined()
    setSettings({ list: 'full', size: '1' })
    expect(html.dataset.ckList).toBeUndefined()
    expect(html.dataset.ckSize).toBe('1')
    stop!()
    stop = undefined
    expect(html.dataset.ckSize).toBeUndefined()
  })
})

describe('el panel', () => {
  const button = () => q<HTMLButtonElement>('[data-ck-settings]')!
  const panel = () => q<HTMLDialogElement>('dialog.ckset')
  const radio = (name: string, value: string) =>
    panel()!.querySelector<HTMLInputElement>(`input[name="ckset-${name}"][value="${value}"]`)!
  const choose = (name: string, value: string) => {
    radio(name, value).checked = true
    radio(name, value).dispatchEvent(new Event('change', { bubbles: true }))
  }
  const press = async () => {
    button().click()
    await vi.dynamicImportSettled()
  }

  // happy-dom no tiene popover.
  beforeEach(() => {
    HTMLElement.prototype.showPopover = function () {
      this.toggleAttribute('data-test-open', true)
    }
    HTMLElement.prototype.hidePopover = function () {
      this.removeAttribute('data-test-open')
    }
  })
  const isOpen = () => panel()?.hasAttribute('data-test-open') || panel()?.open || false

  it('el botón espera a la isla y no carga el panel hasta pulsarlo', async () => {
    expect(button().disabled).toBe(true)
    expect(button().getAttribute('aria-label')).toBe('Ajustes de la checklist')
    await start()
    expect(button().disabled).toBe(false)
    expect(panel()).toBeNull()
  })

  it('se abre con el foco dentro; Escape lo cierra y el foco vuelve al botón', async () => {
    await start()
    await press()
    expect(isOpen()).toBe(true)
    expect(button().getAttribute('aria-expanded')).toBe('true')
    expect(document.activeElement?.getAttribute('aria-label')).toBe('Cerrar los ajustes')
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
    expect(isOpen()).toBe(false)
    expect(button().getAttribute('aria-expanded')).toBe('false')
    expect(document.activeElement).toBe(button())
  })

  it('enseña lo guardado, aplica cada cambio al momento y vuelve a lo de fábrica', async () => {
    save({ size: '3' })
    await start()
    await press()
    const reset = panel()!.querySelector<HTMLButtonElement>('[data-ckset-reset]')!
    expect(radio('size', '3').checked).toBe(true)
    choose('list', 'compact')
    expect(stored()).toMatchObject({ list: 'compact', size: '3' })
    expect(html.dataset.ckList).toBe('compact')
    expect(reset.disabled).toBe(false)
    reset.click()
    expect(radio('list', 'full').checked).toBe(true)
    expect(radio('size', '2').checked).toBe(true)
    expect(reset.disabled).toBe(true)
    expect(html.dataset.ckList).toBeUndefined()
  })

  it('«Restablecer» no toca lo que recuerda la lista del Ocre, que no está en el panel', async () => {
    save({ ocre: 'hide' })
    await start()
    await press()
    const reset = panel()!.querySelector<HTMLButtonElement>('[data-ckset-reset]')!
    expect(reset.disabled).toBe(true)
    choose('list', 'compact')
    reset.click()
    expect(stored()).toMatchObject({ list: 'full', ocre: 'hide' })
  })

  it('«Pendientes» cambia «Pasos hechos» con el panel abierto', async () => {
    await start()
    await press()
    q('[data-ck-f="todo"]')!.click()
    expect(radio('done', 'hide').checked).toBe(true)
  })

  it('en el móvil es una hoja modal', async () => {
    wide(false)
    await start()
    const modal = vi.spyOn(HTMLDialogElement.prototype, 'showModal')
    await press()
    expect(modal).toHaveBeenCalledOnce()
  })

  it('se va con la isla', async () => {
    await start()
    await press()
    stop!()
    stop = undefined
    expect(panel()).toBeNull()
  })
})

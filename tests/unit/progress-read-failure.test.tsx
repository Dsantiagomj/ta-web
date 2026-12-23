// @vitest-environment happy-dom
import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { startProgress } from '@/components/checklist/progress-ui'
import { startSouls } from '@/components/checklist/souls-ui'
import { QuestDock, QuestEnd } from '@/components/game/QuestDone'
import { startPlanner } from '@/components/planner/planner-island'
import {
  backupFile,
  parseProgress,
  PROGRESS_KEY,
  readProgress,
} from '@/lib/checklists/progress/store'

// Una lectura que falla no es «no hay nada guardado»: marcar algo no puede borrar lo que hay, falle
// la lectura que falle, ni lo que otra pestaña guardó después de abrir.
const quests = (...ids: number[]) => Object.fromEntries(ids.map((id) => [id, { o: 'done', at: 1 }]))
const saved = (...ids: number[]) =>
  JSON.stringify({
    v: 1,
    quests: quests(...ids),
    steps: {},
    prereqs: {},
    owned: {},
    souls: { 62: 4 },
    migrated: {},
  })

let restore = () => {}
/** Falla solo la lectura número `nth` del progreso, o todas con «todas». */
function failRead(nth: number | 'todas') {
  const real = localStorage.getItem.bind(localStorage)
  let reads = 0
  const spy = vi.spyOn(localStorage, 'getItem').mockImplementation((key: string) => {
    if (key === PROGRESS_KEY && (++reads === nth || nth === 'todas')) throw new Error('read failed')
    return real(key)
  })
  restore = () => spy.mockRestore()
}

beforeEach(() => {
  vi.resetModules()
  localStorage.clear()
  localStorage.setItem(PROGRESS_KEY, saved(900))
})
afterEach(() => {
  restore()
  vi.unstubAllGlobals()
  document.body.innerHTML = ''
})

function openSteps() {
  document.body.innerHTML = `<div class="ck-q" data-q="11" data-q-step="1"><button data-q-hit data-name="Once"></button></div><p data-ck-toast hidden></p>`
  const ui = startProgress(
    {
      checklistId: 1,
      slug: 'lista',
      version: '1',
      steps: [['a', null, [[11, 'mandatory']]]],
      closes: [],
      prerequisites: [],
      compositeKeys: [],
      optionalDoneBy: [],
      anyOf: [],
      completedBy: [],
      legacy: undefined,
      weights: [],
      objectives: {},
      prereqs: {},
      parents: {},
      checklists: {},
      legacyIds: {},
      names: {},
      items: [],
    } as never,
    { pick: vi.fn(), refilter: vi.fn() },
  )
  return () => ui.destroy()
}

function openSouls() {
  window.matchMedia = vi.fn(() => ({ matches: true, addEventListener() {} })) as never
  document.body.innerHTML = `<main class="ck"><ul><li data-soul="70" data-type="monster" data-search="a"><input type="checkbox" data-sl-own="70"></li></ul></main><p data-ck-toast hidden></p>`
  return startSouls({ slug: 'almas', souls: [], legacy: undefined } as never)
}

function openPlanner() {
  vi.stubGlobal(
    'fetch',
    vi.fn(async () => Response.json({ entries: [], now: 1 })),
  )
  window.history.replaceState(null, '', '/planificador?dofus=e')
  document.body.innerHTML = `<main data-plan-root><p data-plan-who hidden></p><ul data-plan-grid><li><button type="button" data-pick="e" aria-pressed="false"><span data-plan-note></span></button></li></ul><div data-plan-out></div></main>`
  const quest = {
    id: 1,
    title: 'M',
    slug: 'm',
    level: 1,
    zone: 'A',
    npc: 'n',
    x: 1,
    y: 1,
    giver: null,
    prereqs: [],
    dungeons: [],
    needs: [],
  }
  const stop = startPlanner(
    document.querySelector('main')!,
    {
      dofus: [{ slug: 'e', name: 'E', egg: null, rows: [[1]], dungeons: [] }],
      quests: { '1': quest },
      dungeons: {},
      items: {},
    } as never,
    [],
  )
  if (!document.querySelector('[data-plan-done]')) {
    document.querySelector<HTMLElement>('[data-pick]')!.click()
  }
  return stop
}

async function openQuest() {
  document.body.innerHTML = renderToStaticMarkup(
    <main>
      <QuestEnd id={5} />
      <QuestDock id={5} />
    </main>,
  )
  ;(await import('@/components/game/quest-done-island')).startQuestDone()
  return () => {}
}

describe.each([
  ['una checklist de pasos', openSteps, '[data-q-hit]'],
  ['una checklist de almas', openSouls, '[data-sl-own]'],
  ['el planificador', openPlanner, '[data-plan-done]'],
  ['el botón de misión hecha', openQuest, '.qd__btn--on'],
])('%s conserva lo guardado', (_name, open, selector) => {
  const click = () => document.querySelector<HTMLElement>(selector)!.click()
  const kept = () => {
    restore()
    const now = readProgress(localStorage)
    return [...Object.keys(now.quests), ...Object.keys(now.souls)]
  }

  it.each([1, 2, 3, 4, 5, 6, 'todas'] as const)('si al abrir falla la lectura %s', async (nth) => {
    failRead(nth)
    const stop = await open()
    if (nth === 'todas') restore()
    click()
    stop()
    expect(kept()).toEqual(expect.arrayContaining(['900', '62']))
  })

  it.each([1, 2, 3, 4, 'todas'] as const)(
    'si al marcar falla la lectura %s, también lo de otra pestaña',
    async (nth) => {
      const stop = await open()
      localStorage.setItem(PROGRESS_KEY, saved(900, 901))
      failRead(nth)
      click()
      stop()
      expect(kept()).toEqual(expect.arrayContaining(['900', '901', '62']))
    },
  )
})

describe.each([
  ['una checklist de pasos', openSteps],
  ['una checklist de almas', openSouls],
])('%s, al restaurar una copia', (_name, open) => {
  const toast = () => document.querySelector('[data-ck-toast]')!
  const restoreCopy = () => {
    const file = JSON.stringify(backupFile(parseProgress(saved(700)), new Date(0)))
    document.body.insertAdjacentHTML('beforeend', '<input type="file" data-ck-restore>')
    const input = document.querySelector<HTMLInputElement>('[data-ck-restore]')!
    Object.defineProperty(input, 'files', { value: [new File([file], 'copia.json')] })
    input.dispatchEvent(new Event('change', { bubbles: true }))
    return vi.waitFor(() => expect(toast().textContent).not.toBe(''))
  }

  it('dice que está restaurada cuando se guardó', async () => {
    const stop = await open()
    await restoreCopy()
    stop()
    expect(toast().textContent).toBe('Copia restaurada.')
    expect(Object.keys(readProgress(localStorage).quests)).toEqual(['700'])
  })

  it('si no se pudo guardar lo dice, aunque ya lo hubiera dicho antes', async () => {
    const stop = await open()
    const spy = vi.spyOn(localStorage, 'setItem').mockImplementation(() => {
      throw new DOMException('lleno', 'QuotaExceededError')
    })
    document.querySelector<HTMLElement>('[data-q-hit], [data-sl-own]')!.click()
    toast().textContent = ''
    await restoreCopy()
    stop()
    spy.mockRestore()
    expect(toast().textContent).toMatch(/^Este navegador no deja guardar/)
  })
})

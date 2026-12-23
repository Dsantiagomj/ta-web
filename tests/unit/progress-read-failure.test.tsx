// @vitest-environment happy-dom
import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'

import { startProgress } from '@/components/checklist/progress-ui'
import { startSouls } from '@/components/checklist/souls-ui'
import { QuestDock, QuestEnd } from '@/components/game/QuestDone'
import { startPlanner } from '@/components/planner/planner-island'
import { PROGRESS_KEY, readProgress } from '@/lib/checklists/progress/store'

// Una lectura que falla, con la escritura funcionando, no puede borrar lo guardado al marcar.
const SAVED =
  '{"v":1,"quests":{"900":{"o":"done","at":1}},"steps":{},"prereqs":{},"owned":{},"souls":{"62":4},"migrated":{}}'

beforeEach(() => {
  localStorage.clear()
  localStorage.setItem(PROGRESS_KEY, SAVED)
})
afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
  document.body.innerHTML = ''
})

function clickWhileReadsFail(selector: string) {
  const real = localStorage.getItem.bind(localStorage)
  const spy = vi.spyOn(localStorage, 'getItem').mockImplementation((key: string) => {
    if (key === PROGRESS_KEY) throw new Error('read failed')
    return real(key)
  })
  document.querySelector<HTMLElement>(selector)!.click()
  spy.mockRestore()
}
const expectKept = () => {
  expect(Object.keys(readProgress(localStorage).quests)).toContain('900')
  expect(Object.keys(readProgress(localStorage).souls)).toContain('62')
}

it('una checklist de pasos conserva lo guardado', () => {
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
  clickWhileReadsFail('[data-q-hit]')
  ui.destroy()
  expectKept()
})

it('una checklist de almas conserva lo guardado', () => {
  window.matchMedia = vi.fn(() => ({ matches: true, addEventListener() {} })) as never
  document.body.innerHTML = `<main class="ck"><ul><li data-soul="70" data-type="monster" data-search="a"><input type="checkbox" data-sl-own="70"></li></ul></main><p data-ck-toast hidden></p>`
  const stop = startSouls({ slug: 'almas', souls: [], legacy: undefined } as never)
  clickWhileReadsFail('[data-sl-own]')
  stop()
  expectKept()
})

it('el planificador conserva lo guardado', () => {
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
  clickWhileReadsFail('[data-plan-done]')
  stop()
  expectKept()
})

it('el botón de misión hecha conserva lo guardado', async () => {
  document.body.innerHTML = renderToStaticMarkup(
    <main>
      <QuestEnd id={5} />
      <QuestDock id={5} />
    </main>,
  )
  ;(await import('@/components/game/quest-done-island')).startQuestDone()
  clickWhileReadsFail('.qd__btn--on')
  expectKept()
})

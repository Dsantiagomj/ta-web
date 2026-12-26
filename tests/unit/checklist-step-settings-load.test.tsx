// @vitest-environment happy-dom
import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, expect, it, vi } from 'vitest'

import { StepDetail } from '@/components/checklist/StepDetail'
import { startProgress, type ProgressUi } from '@/components/checklist/progress-ui'
import { setSettings } from '@/components/checklist/settings'
import type { ChecklistIslandData, StepView } from '@/lib/checklists/page'

// Lo que aplica los ajustes de dentro del paso (step-settings.ts) baja solo a quien cambia uno: las
// checklists van justas de su presupuesto de JavaScript (lighthouserc.cjs).
const loaded = vi.hoisted(() => vi.fn())
vi.mock('@/components/checklist/step-settings', (original) => {
  loaded()
  return original()
})

const step = {
  stepId: 'id-1',
  n: 1,
  label: 'Paso número 1',
  segments: [],
  hasStop: false,
  hasResolve: false,
  closes: [],
  closedBy: null,
  updates: [],
  resumedIn: [],
  quests: [
    { dofusId: 10, name: 'La obligada', kind: 'mandatory' },
    { dofusId: 11, name: 'La opcional', kind: 'optional' },
  ],
  needs: [],
  bosses: [],
  captures: null,
  note: null,
  search: 'paso',
} as unknown as StepView
const island = {
  slug: 'checklist-x',
  steps: [['id-1', null, step.quests.map((quest) => [quest.dofusId, quest.kind])]],
  weights: [[1, [1, 1]]],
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
} as unknown as ChecklistIslandData

let ui: ProgressUi
afterEach(() => ui.destroy())

it('no baja con los ajustes de fábrica ni al cambiar otro; sí al cambiar uno del paso', async () => {
  localStorage.clear()
  document.body.innerHTML = `<main class="ck">${renderToStaticMarkup(<StepDetail step={step} last={1} />)}</main>`
  const optional = document.querySelector('.ck-q[data-q="11"]')!
  ui = startProgress(island, { pick: vi.fn(), refilter: vi.fn() })
  setSettings({ size: '3' })
  await new Promise((resolve) => setTimeout(resolve, 20))
  expect(loaded).not.toHaveBeenCalled()

  setSettings({ optional: 'hide' })
  await vi.waitFor(() => expect(optional.hasAttribute('hidden')).toBe(true))
  expect(loaded).toHaveBeenCalledTimes(1)
})

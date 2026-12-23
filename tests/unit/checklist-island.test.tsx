// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { ChecklistIsland } from '@/components/checklist/ChecklistIsland'
import { startChecklist } from '@/components/checklist/checklist-ui'
import type { ChecklistIslandData } from '@/lib/checklists/page'

// La isla se monta una vez por checklist: una vista previa que se refresca le pasa un objeto
// nuevo con lo mismo, y eso no puede volver a empezar (la pestaña, el paso abierto). Solo una versión nueva de la checklist la reinicia.

const stop = vi.fn()
vi.mock('@/components/checklist/checklist-ui', () => ({ startChecklist: vi.fn(() => stop) }))

const island = (version: string): ChecklistIslandData => ({
  checklistId: 7,
  slug: 'checklist-nebuloso',
  version,
  steps: [['a', 1, []]],
  closes: [],
  optionalDoneBy: [],
  prerequisites: [],
  compositeKeys: [],
  anyOf: [],
  completedBy: [],
  legacy: undefined,
  weights: [[1, []]],
  objectives: {},
  prereqs: {},
  parents: {},
  checklists: {},
  legacyIds: {},
  names: {},
  items: [],
})

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

describe('ChecklistIsland', () => {
  afterEach(() => vi.clearAllMocks())

  it('no vuelve a empezar con los mismos datos; sí con una versión nueva', async () => {
    document.body.innerHTML = '<div id="root"></div>'
    const root = createRoot(document.getElementById('root')!)
    // La isla carga checklist-ui.ts con import(): cada paso espera a que llegue.
    const render = async (data: ChecklistIslandData) => {
      await act(async () => root.render(<ChecklistIsland data={data} />))
      await act(() => vi.dynamicImportSettled())
    }
    await render(island('1'))
    await render(island('1'))
    expect(startChecklist).toHaveBeenCalledTimes(1)
    expect(stop).not.toHaveBeenCalled()
    await render(island('2'))
    expect(startChecklist).toHaveBeenCalledTimes(2)
    expect(stop).toHaveBeenCalledTimes(1)
    await act(async () => root.unmount())
    expect(stop).toHaveBeenCalledTimes(2)
  })
})

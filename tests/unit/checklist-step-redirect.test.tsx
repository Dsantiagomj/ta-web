// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

// La página de un paso (/<slug>/paso/<n>) lleva a la checklist solo si la isla que lo abre allí se
// pudo descargar: con ella rota, la checklist enlazaría esta página y esta volvería a ella.

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

describe('StepPageRedirect', () => {
  let root: Root
  let replace: ReturnType<typeof vi.spyOn>

  beforeEach(() => {
    vi.resetModules()
    document.body.innerHTML = '<div id="root"></div>'
    root = createRoot(document.getElementById('root')!)
    replace = vi.spyOn(location, 'replace').mockImplementation(() => {})
  })
  afterEach(async () => {
    await act(async () => root.unmount())
    vi.doUnmock('@/components/checklist/checklist-ui')
    vi.restoreAllMocks()
  })

  const mount = async () => {
    const { StepPageRedirect } = await import('@/components/checklist/StepPageRedirect')
    await act(async () => root.render(<StepPageRedirect to="/checklist-x#paso-2" />))
    await act(() => vi.dynamicImportSettled())
  }

  it('lleva a la checklist con el paso en la dirección', async () => {
    vi.doMock('@/components/checklist/checklist-ui', () => ({ startChecklist: vi.fn() }))
    await mount()
    expect(replace).toHaveBeenCalledExactlyOnceWith('/checklist-x#paso-2')
  })

  it('si la isla no se descarga, el paso se queda aquí', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {})
    vi.doMock('@/components/checklist/checklist-ui', () => {
      throw new Error('sin red')
    })
    await mount()
    await vi.waitFor(() => expect(error).toHaveBeenCalled())
    expect(replace).not.toHaveBeenCalled()
  })
})

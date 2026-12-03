// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

// La vista previa de la tarjeta del índice /guias-dofus en «Ficha y tarjeta» (odd/tasks/
// panel-escritura.md, S5): lee el formulario y enseña lo que saldrá. No guarda nada.

const form = vi.hoisted(() => ({ values: {} as Record<string, unknown> }))

vi.mock('@payloadcms/ui', () => ({
  useFormFields: (selector: (state: [Record<string, { value: unknown }>]) => unknown) =>
    selector([
      Object.fromEntries(Object.entries(form.values).map(([key, value]) => [key, { value }])),
    ]),
}))

const { DofusCardPreview } = await import('@/components/dofus-admin/DofusCardPreview')

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

let container: HTMLElement
let root: Root

beforeEach(() => {
  container = document.createElement('div')
  document.body.append(container)
  root = createRoot(container)
  form.values = { name: 'Dofus Nebuloso', level: 100, tag: 'primordial', color: '#8a7cf0' }
})

afterEach(() => {
  act(() => root.unmount())
  container.remove()
})

const render = () => act(() => root.render(<DofusCardPreview />))
const card = () => container.querySelector<HTMLElement>('.ta-dcard')!

describe('DofusCardPreview', () => {
  it('enseña el nombre, el nivel y la etiqueta como los pone la tarjeta del índice', () => {
    render()
    expect(card().textContent).toContain('Dofus Nebuloso')
    expect(card().textContent).toContain('Nivel 100')
    expect(card().querySelector('.ta-dcard__tag')?.textContent).toBe('Primordial')
  })

  it('el brillo del huevo toma el color del formulario', () => {
    render()
    expect(card().style.getPropertyValue('--egg')).toBe('#8a7cf0')
  })

  it('un color que no es hexadecimal no pinta brillo', () => {
    form.values.color = 'violeta'
    render()
    expect(card().style.getPropertyValue('--egg')).toBe('')
  })

  it('sin etiqueta ni nivel no salen; sin nombre dice que falta', () => {
    form.values = {}
    render()
    expect(card().querySelector('.ta-dcard__tag')).toBeNull()
    expect(card().textContent).not.toContain('Nivel')
    expect(card().textContent).toContain('Sin nombre todavía')
  })

  it('se anuncia como vista previa, con su título', () => {
    render()
    const region = container.querySelector('[aria-label]')!
    expect(region.getAttribute('aria-label')).toBe('Así se verá en /guias-dofus')
  })
})

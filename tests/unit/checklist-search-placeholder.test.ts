// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest'

import { fitPlaceholder } from '@/components/checklist/checklist-ui'

// UX-17: el buscador enseña el texto largo si cabe y el corto (`data-short`) si no. La vista
// previa del panel vuelve a arrancar la isla; el texto largo no se pierde por eso.

const LONG = 'Buscar paso por número o texto'
const SHORT = 'Buscar paso'

let resize: (() => void)[] = []
class FakeObserver {
  constructor(private readonly callback: () => void) {
    resize.push(() => this.callback())
  }
  observe() {}
  disconnect() {}
}

function field(width: number) {
  const input = document.createElement('input')
  input.placeholder = LONG
  input.dataset.short = SHORT
  input.style.paddingLeft = '0px'
  input.style.paddingRight = '0px'
  Object.defineProperty(input, 'clientWidth', { configurable: true, value: width })
  document.body.append(input)
  return input
}
const setWidth = (input: HTMLInputElement, width: number) =>
  Object.defineProperty(input, 'clientWidth', { configurable: true, value: width })

afterEach(() => {
  resize = []
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
  document.body.replaceChildren()
})

describe('el texto de ejemplo del buscador', () => {
  const stubs = () => {
    vi.stubGlobal('ResizeObserver', FakeObserver)
    const create = document.createElement.bind(document)
    vi.spyOn(document, 'createElement').mockImplementation(((tag: string) => {
      const el = create(tag)
      if (tag === 'canvas') {
        Object.assign(el, {
          getContext: () => ({ font: '', measureText: (t: string) => ({ width: t.length * 10 }) }),
        })
      }
      return el
    }) as typeof document.createElement)
  }

  it('corto si el largo no cabe, largo otra vez al ensancharse', () => {
    stubs()
    const input = field(150)
    fitPlaceholder(input)
    resize.forEach((fire) => fire())
    expect(input.placeholder).toBe(SHORT)
    setWidth(input, 400)
    resize.forEach((fire) => fire())
    expect(input.placeholder).toBe(LONG)
  })

  it('al volver a arrancar con el campo estrecho, recupera el largo al ensancharse', () => {
    stubs()
    const input = field(150)
    fitPlaceholder(input)?.disconnect()
    resize.forEach((fire) => fire())
    expect(input.placeholder).toBe(SHORT)
    resize = []
    fitPlaceholder(input)
    setWidth(input, 400)
    resize.forEach((fire) => fire())
    expect(input.placeholder).toBe(LONG)
  })
})

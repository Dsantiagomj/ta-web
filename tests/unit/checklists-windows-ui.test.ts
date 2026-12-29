// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { startWindows, type Windows } from '@/components/checklists/windows/windows-ui'

// Abrir los ventanales de /checklists: con el ratón encima, con el foco o con el primer toque.

let stacked = false
let list: HTMLElement
let windows: Windows

beforeEach(() => {
  vi.useFakeTimers()
  stacked = false
  vi.stubGlobal('matchMedia', (query: string) => ({
    get matches() {
      return query.includes('max-width') && stacked
    },
  }))
  document.body.innerHTML = `<ul>
    <li class="is-on" data-window="a"><a href="#a">A</a></li>
    <li data-window="b"><a href="#b">B</a></li>
    <li data-window="c"><a href="#c">C</a></li>
    <li><div>???</div></li>
  </ul>`
  list = document.querySelector('ul')!
  windows = startWindows(list)
})
afterEach(() => {
  windows.stop()
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

const at = (slug: string) => list.querySelector<HTMLElement>(`[data-window="${slug}"]`)!
const open = () =>
  [...list.querySelectorAll<HTMLElement>('.is-on')].map(({ dataset }) => dataset.window)
const enter = (slug: string, pointerType = 'mouse') =>
  at(slug).dispatchEvent(Object.assign(new Event('pointerenter'), { pointerType }))
const click = (slug: string, more: MouseEventInit = {}) => {
  const event = new MouseEvent('click', { bubbles: true, cancelable: true, ...more })
  at(slug).querySelector('a')!.dispatchEvent(event)
  return event.defaultPrevented
}

describe('startWindows', () => {
  it('el ratón abre la que tiene debajo si se queda; las que solo cruza, no', () => {
    enter('b')
    at('b').dispatchEvent(new Event('pointerleave'))
    enter('c')
    vi.advanceTimersByTime(89)
    expect(open()).toEqual(['a'])
    vi.advanceTimersByTime(1)
    expect(open()).toEqual(['c'])
  })

  it('en columna pasar por encima no abre nada, ni el dedo en la fila', () => {
    enter('b', 'touch')
    stacked = true
    enter('c')
    vi.advanceTimersByTime(500)
    expect(open()).toEqual(['a'])
  })

  it('el foco del teclado abre la suya', () => {
    at('b')
      .querySelector('a')!
      .dispatchEvent(new Event('focusin', { bubbles: true }))
    expect(open()).toEqual(['b'])
  })

  it('el primer toque abre sin entrar, aunque el foco llegue antes; el segundo entra', () => {
    stacked = true
    at('b').dispatchEvent(new Event('pointerdown'))
    at('b')
      .querySelector('a')!
      .dispatchEvent(new Event('focusin', { bubbles: true }))
    expect(open()).toEqual(['a'])
    expect(click('b')).toBe(true)
    expect(open()).toEqual(['b'])
    expect(click('b')).toBe(false)
  })

  it('abrir una cerrada en otra pestaña es entrar', () => {
    expect(click('b', { metaKey: true })).toBe(false)
    expect(click('b', { ctrlKey: true })).toBe(false)
    expect(open()).toEqual(['a'])
  })

  it('en columna, si la elegida queda fuera de la pantalla, sube hasta ella', () => {
    stacked = true
    const scroll = vi.fn()
    vi.stubGlobal('scrollBy', scroll)
    at('c').getBoundingClientRect = () => ({ top: -300, bottom: 200 }) as DOMRect
    click('c')
    vi.advanceTimersByTime(380)
    expect(scroll).toHaveBeenCalledWith({ top: -390, behavior: 'smooth' })
  })

  it('la que sugiere el progreso se abre solo si nadie eligió otra', () => {
    windows.suggest('c')
    expect(open()).toEqual(['c'])
    windows.suggest('no-esta')
    expect(open()).toEqual(['c'])
    click('b')
    windows.suggest('a')
    expect(open()).toEqual(['b'])
  })

  it('al pararlo deja de escuchar', () => {
    windows.stop()
    expect(click('b')).toBe(false)
    expect(open()).toEqual(['a'])
  })
})

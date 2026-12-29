// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

// Las escenas de la cabecera: scenes-ui.ts abre y cierra lo que ya pintó el servidor. El módulo
// guarda la cabecera en la que escucha, así que cada prueba lo carga de nuevo.

let ui: typeof import('@/components/site/scenes/scenes-ui')
let resize: () => void
let folds: { keyframes: Keyframe[]; done: () => void }[]
const listeners: [EventTarget, string, EventListenerOrEventListenerObject, unknown][] = []

const $ = <T extends HTMLElement = HTMLElement>(selector: string) =>
  document.querySelector<T>(selector)!
const bar = () => $('[data-site-header]')
const button = (key: string) => $(`[data-opens="${key}"]`)
const panel = (key: string) => $(`#menu-${key}`)
const expanded = () =>
  [...document.querySelectorAll('[aria-expanded="true"]')].map((el) =>
    el.getAttribute('aria-controls'),
  )
const press = (key: string) =>
  document.activeElement!.dispatchEvent(
    new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }),
  )
const over = (el: Element, pointerType = 'mouse') =>
  el.dispatchEvent(new PointerEvent('pointerover', { bubbles: true, pointerType }))

beforeEach(async () => {
  vi.resetModules()
  vi.useFakeTimers()
  folds = []
  vi.stubGlobal('matchMedia', () => ({ matches: false }))
  vi.stubGlobal(
    'ResizeObserver',
    class {
      constructor(callback: () => void) {
        resize = callback
      }
      observe() {}
      unobserve() {}
    },
  )
  // Los escuchas de `document` y `window` se quitan al acabar cada prueba.
  for (const target of [document, window]) {
    const add = target.addEventListener.bind(target)
    vi.spyOn(target, 'addEventListener').mockImplementation(((
      type: string,
      listener: EventListenerOrEventListenerObject,
      options: unknown,
    ) => {
      listeners.push([target, type, listener, options])
      add(type, listener, options as AddEventListenerOptions)
    }) as typeof target.addEventListener)
  }
  HTMLElement.prototype.animate = vi.fn((keyframes: Keyframe[]) => {
    let done = () => {}
    const finished = new Promise<void>((resolve) => (done = resolve))
    folds.push({ keyframes, done })
    return { finished, cancel: () => {} } as unknown as Animation
  }) as never
  HTMLElement.prototype.scrollIntoView = vi.fn()
  const item = (key: string, body: string) => `<li>
    <button class="np" aria-expanded="false" aria-controls="menu-${key}" data-opens="${key}"></button>
    <div class="panel" id="menu-${key}" hidden>${body}</div></li>`
  document.body.innerHTML = `<header data-site-header><nav><ul>
      ${item('misiones', '<a href="/uno">Uno</a><a href="/dos">Dos</a><p>Texto</p>')}
      ${item('checklists', '<a href="/a" data-place="0">A</a><a href="/b" data-place="1">B</a>')}
    </ul></nav><button id="lupa"></button>
    <div class="scenes">
      <img data-scene="misiones" data-place="0" data-src="/m.avif">
      <img data-scene="checklists" data-place="0" data-src="/c0.avif">
      <img data-scene="checklists" data-place="1" data-src="/c1.avif">
    </div></header>
    <main><button id="fuera"></button></main>
    <ul><li><button class="strip__b" aria-expanded="false" aria-controls="sheet-uno"></button>
      <div id="sheet-uno" hidden></div></li>
      <li><button class="strip__b" aria-expanded="false" aria-controls="sheet-dos"></button>
      <div id="sheet-dos" hidden></div></li></ul>`
  Object.defineProperty(panel('misiones'), 'offsetHeight', { value: 400, configurable: true })
  Object.defineProperty(panel('checklists'), 'offsetHeight', { value: 500, configurable: true })
  button('misiones').getBoundingClientRect = () => ({ left: 200, width: 120 }) as DOMRect
  ui = await import('@/components/site/scenes/scenes-ui')
  ui.start(bar())
})

afterEach(() => {
  for (const [target, type, listener, options] of listeners.splice(0))
    target.removeEventListener(type, listener, options as EventListenerOptions)
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
  vi.useRealTimers()
  document.body.innerHTML = ''
})

describe('abrir y cerrar una escena', () => {
  it('abre la suya con su fondo, su alto y la marca bajo su botón', () => {
    ui.toggle(button('misiones'))
    expect(expanded()).toEqual(['menu-misiones'])
    expect(panel('misiones').hidden).toBe(false)
    expect(bar().dataset.scene).toBe('misiones')
    expect(bar().style.getPropertyValue('--scene-h')).toBe('400px')
    expect(bar().style.getPropertyValue('--mark-x')).toBe('200px')
    expect(bar().style.getPropertyValue('--mark-w')).toBe('120px')
    const on = [...document.querySelectorAll<HTMLImageElement>('.scenes img[data-on]')]
    expect(on.map((img) => img.getAttribute('src'))).toEqual(['/m.avif'])
    // Los de las otras no se piden.
    expect(document.querySelectorAll('.scenes img[src]')).toHaveLength(1)
  })

  it('el mismo botón la cierra, y otro la cambia por la suya', () => {
    ui.toggle(button('misiones'))
    ui.toggle(button('checklists'))
    expect(expanded()).toEqual(['menu-checklists'])
    expect(panel('misiones').hidden).toBe(true)
    ui.toggle(button('checklists'))
    expect(expanded()).toEqual([])
    expect(panel('checklists').hidden).toBe(true)
    expect(bar().dataset.scene).toBeUndefined()
  })

  it('si lo de dentro crece, el fondo también', () => {
    ui.toggle(button('misiones'))
    Object.defineProperty(panel('misiones'), 'offsetHeight', { value: 520 })
    resize()
    expect(bar().style.getPropertyValue('--scene-h')).toBe('520px')
  })

  it('Escape la cierra y devuelve el foco a su botón', () => {
    ui.toggle(button('misiones'))
    panel('misiones').querySelector('a')!.focus()
    press('Escape')
    expect(expanded()).toEqual([])
    expect(document.activeElement).toBe(button('misiones'))
  })

  it('se cierra al pulsar fuera o un enlace de dentro, no su texto', () => {
    const click = (selector: string) => {
      ui.toggle(button('misiones'))
      const el = $(selector)
      el.addEventListener('click', (event) => event.preventDefault())
      el.click()
      const open = expanded().length > 0
      ui.close()
      return open
    }
    expect(click('#fuera')).toBe(false)
    expect(click('#menu-misiones a')).toBe(false)
    expect(click('#menu-misiones p')).toBe(true)
  })

  it('se cierra cuando el foco sale de ella con el tabulador', () => {
    ui.toggle(button('misiones'))
    button('misiones').focus()
    panel('misiones').querySelector('a')!.focus()
    expect(expanded()).toEqual(['menu-misiones'])
    $('#lupa').focus()
    expect(expanded()).toEqual([])
  })
})

describe('el ratón', () => {
  it('con una abierta, pasar por otra sección la cambia tras una pausa', () => {
    ui.toggle(button('misiones'))
    over(button('checklists'))
    expect(expanded()).toEqual(['menu-misiones'])
    vi.advanceTimersByTime(100)
    expect(expanded()).toEqual(['menu-checklists'])
  })

  it('sin ninguna abierta, o con el dedo, pasar por encima no abre nada', () => {
    over(button('misiones'))
    vi.advanceTimersByTime(200)
    expect(expanded()).toEqual([])
    ui.toggle(button('misiones'))
    over(button('checklists'), 'touch')
    vi.advanceTimersByTime(200)
    expect(expanded()).toEqual(['menu-misiones'])
  })

  it('el fondo de Checklists sigue al personaje señalado, también con el teclado', () => {
    ui.toggle(button('checklists'))
    const place = () => $('.scenes img[data-on]').getAttribute('src')
    expect(place()).toBe('/c0.avif')
    over($('[data-place="1"]'))
    expect(place()).toBe('/c1.avif')
    $('#menu-checklists a').focus()
    expect(place()).toBe('/c0.avif')
  })
})

describe('las flechas', () => {
  it('entran desde el botón, recorren los enlaces y no se salen', () => {
    ui.toggle(button('misiones'))
    button('misiones').focus()
    const at = () => document.activeElement!.textContent
    press('ArrowDown')
    expect(at()).toBe('Uno')
    press('ArrowRight')
    press('ArrowDown')
    expect(at()).toBe('Dos')
    press('Home')
    expect(at()).toBe('Uno')
    press('End')
    expect(at()).toBe('Dos')
    press('ArrowUp')
    press('ArrowLeft')
    expect(at()).toBe('Uno')
  })
})

describe('las franjas del móvil', () => {
  const strip = (key: string) => $(`[aria-controls="sheet-${key}"]`)
  const box = (key: string) => $(`#sheet-${key}`)

  it('abrir una cierra la otra, y cada una se oculta al acabar de plegarse', async () => {
    ui.toggleStrip(strip('uno'))
    expect(expanded()).toEqual(['sheet-uno'])
    folds[0].done()
    await vi.advanceTimersByTimeAsync(0)
    expect(box('uno').hidden).toBe(false)
    expect(strip('uno').scrollIntoView).toHaveBeenCalled()

    ui.toggleStrip(strip('dos'))
    expect(expanded()).toEqual(['sheet-dos'])
    expect(box('uno').hidden).toBe(false)
    folds.forEach((fold) => fold.done())
    await vi.advanceTimersByTimeAsync(0)
    expect(box('uno').hidden).toBe(true)
    expect(box('dos').hidden).toBe(false)

    ui.toggleStrip(strip('dos'))
    expect(folds.at(-1)!.keyframes.at(-1)).toEqual({ height: '0px' })
    expect(expanded()).toEqual([])
  })
})

// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { handFunction } from '@/components/site/hand/hand-script'

// La mano de cartas del pie: un script inline la reparte al llegar y, con una carta señalada, el
// zaap abre su paisaje. Sin él, o sin movimiento, las cartas ya están en su sitio.

const run = new Function(`return (${handFunction})`)() as (scene: HTMLElement | null) => void

let seen: (share: number) => void
let still: boolean
let scene: HTMLElement
let map: HTMLImageElement
let trips: HTMLImageElement[]
let links: HTMLAnchorElement[]

/** El pie, por debajo de la pantalla: es lo normal al cargar. */
function mount(top = 3000, complete = true) {
  document.body.innerHTML = `<div class="hand"><img class="hand__map" alt="">
    <img class="hand__trip" alt=""><img class="hand__trip" alt="">
    <ul class="hand__cards">
      <li><a href="/a" data-land="/a.avif" data-land-set="/a-800.avif 800w, /a.avif 1600w">A</a></li>
      <li><a href="/b" data-land="/b.avif">B</a></li>
    </ul></div>`
  scene = document.querySelector<HTMLElement>('.hand')!
  map = document.querySelector<HTMLImageElement>('.hand__map')!
  Object.defineProperty(map, 'complete', { value: complete })
  scene.getBoundingClientRect = () => ({ top }) as DOMRect
  trips = [...document.querySelectorAll<HTMLImageElement>('.hand__trip')]
  links = [...document.querySelectorAll('a')]
  run(scene)
}

const point = (target: Element, type: string, pointerType = 'mouse') =>
  target.dispatchEvent(new PointerEvent(type, { bubbles: true, pointerType }))
const open = () => trips.filter((img) => img.hasAttribute('data-on')).map((img) => img.src)

beforeEach(() => {
  vi.useFakeTimers()
  still = false
  vi.stubGlobal('matchMedia', () => ({ matches: still }))
  vi.stubGlobal(
    'IntersectionObserver',
    class {
      constructor(callback: IntersectionObserverCallback) {
        seen = (share) =>
          callback(
            [{ isIntersecting: share > 0, intersectionRatio: share } as IntersectionObserverEntry],
            {} as never,
          )
      }
      observe() {}
    },
  )
  HTMLImageElement.prototype.decode = () => Promise.resolve()
})

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

describe('la mano de cartas del pie', () => {
  it('espera a que llegues y reparte las cartas una vez', () => {
    mount()
    expect(scene.dataset.wait).toBe('')
    seen(1)
    expect(scene.dataset.wait).toBeUndefined()
    expect(scene.dataset.deal).toBe('')
    expect(scene.dataset.seen).toBe('')
    seen(0)
    expect(scene.dataset.seen).toBeUndefined()
    expect(scene.dataset.wait).toBeUndefined()
  })

  it('si el pie ya se ve al cargar, o con movimiento reducido, no esconde ninguna', () => {
    mount(100)
    expect(scene.dataset.wait).toBeUndefined()
    still = true
    mount()
    expect(scene.dataset.wait).toBeUndefined()
    seen(1)
    expect(scene.dataset.seen).toBeUndefined()
  })

  it('con el ratón en una carta abre su paisaje; de una a otra lo cruza y al salir se cierra', async () => {
    mount()
    point(links[0], 'pointerover')
    expect(trips[0].hasAttribute('src')).toBe(false)
    await vi.advanceTimersByTimeAsync(100)
    expect(open()).toEqual([expect.stringContaining('/a.avif')])
    expect(trips.find((img) => img.hasAttribute('data-on'))!.srcset).toContain('/a-800.avif 800w')
    expect(scene.dataset.away).toBe('')

    point(links[1], 'pointerover')
    await vi.advanceTimersByTimeAsync(100)
    expect(open()).toEqual([expect.stringContaining('/b.avif')])

    point(document.querySelector('.hand__cards')!, 'pointerleave')
    await vi.advanceTimersByTimeAsync(400)
    expect(open()).toEqual([])
    expect(scene.dataset.away).toBeUndefined()
  })

  it('pasar por encima deprisa no pide ningún paisaje; el dedo, tampoco', async () => {
    mount()
    point(links[0], 'pointerover')
    point(document.querySelector('.hand__cards')!, 'pointerleave')
    point(links[1], 'pointerover', 'touch')
    await vi.advanceTimersByTimeAsync(500)
    expect(trips.every((img) => !img.hasAttribute('src'))).toBe(true)
  })

  it('sin el pie o sin IntersectionObserver no hace nada', () => {
    expect(() => run(null)).not.toThrow()
    vi.stubGlobal('IntersectionObserver', undefined)
    expect(() => mount()).not.toThrow()
    expect(scene.dataset.wait).toBeUndefined()
  })

  it('el paisaje de fondo entra con un fundido cuando llega; si ya estaba, no espera', () => {
    mount(3000, false)
    expect(map.hasAttribute('data-late')).toBe(true)
    map.dispatchEvent(new Event('load'))
    expect(map.hasAttribute('data-late')).toBe(false)
    mount()
    expect(map.hasAttribute('data-late')).toBe(false)
  })
})

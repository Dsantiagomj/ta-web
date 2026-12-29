// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { AlmanaxSlot } from '@/components/site/scenes/AlmanaxSlot'
import { shiftDay } from '@/lib/almanax/day'
import type { AlmanaxDay } from '@/lib/almanax/types'

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

// El Almanax de la cabecera: hoy cambia cada noche, así que sus días se piden al abrir la escena.

const day = (date: string): AlmanaxDay => ({
  date,
  type: `Bonus ${date}`,
  group: 'botin',
  bonus: `Lo que da el ${date}.`,
  item: 'Pico de tofu',
  icon: null,
  quantity: 13,
  kamas: 2990,
})
const month = (from: string) => Array.from({ length: 31 }, (_, i) => day(shiftDay(from, i)))

let root: Root
let host: HTMLElement
let asked: string[]
let online: boolean
let see: () => void

const settle = () =>
  act(async () => {
    await vi.dynamicImportSettled()
    await new Promise((done) => setTimeout(done, 0))
  })

beforeEach(async () => {
  // Las 23:30 en París, donde aún es día 29.
  vi.spyOn(Date, 'now').mockReturnValue(Date.parse('2026-12-29T22:30:00Z'))
  asked = []
  online = true
  vi.stubGlobal('fetch', async (url: string) => {
    asked.push(url)
    if (!online) throw new TypeError('sin red')
    return Response.json({ days: month(url.includes('2027') ? '2027-01-01' : '2026-12-01') })
  })
  vi.stubGlobal(
    'IntersectionObserver',
    class {
      constructor(callback: IntersectionObserverCallback) {
        see = () => callback([{ isIntersecting: true } as IntersectionObserverEntry], {} as never)
      }
      observe() {}
      disconnect() {}
    },
  )
  host = document.body.appendChild(document.createElement('div'))
  root = createRoot(host)
  await act(async () => root.render(<AlmanaxSlot />))
})

afterEach(() => {
  act(() => root.unmount())
  host.remove()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

const open = async () => {
  await act(async () => see())
  await settle()
  await settle()
}

describe('el Almanax de la cabecera', () => {
  it('no pide nada hasta que se abre su escena', async () => {
    await settle()
    expect(asked).toEqual([])
    expect(host.textContent).toBe('')
  })

  it('enseña la ofrenda de hoy en París y las de los cuatro días que siguen', async () => {
    await open()
    const today = host.querySelector('.sc-days__now')!
    expect(today.textContent).toContain('Hoy, martes 29 de diciembre')
    expect(today.textContent).toContain('13 × Pico de tofu')
    expect(today.textContent).toContain('Lo que da el 2026-12-29.')
    expect(today.textContent).toContain('Cambia en 30 min')
    const next = [...host.querySelectorAll('li')].map((li) => [
      li.querySelector('small')!.textContent,
      li.querySelector('a > span:last-child')!.textContent,
    ])
    // El cambio de año: los días de enero llegan con su mes.
    expect(next).toEqual([
      ['Mañana', 'Bonus 2026-12-30'],
      ['Jueves 31', 'Bonus 2026-12-31'],
      ['Viernes 1', 'Bonus 2027-01-01'],
      ['Sábado 2', 'Bonus 2027-01-02'],
    ])
    expect(asked).toHaveLength(2)
  })

  it.each([
    ['2026-12-29T20:13:20Z', 'Cambia en 2 h 47 min'],
    ['2026-12-29T21:00:00Z', 'Cambia en 2 h'],
    ['2026-12-29T22:00:00Z', 'Cambia en 1 h'],
    ['2026-12-29T22:59:30Z', 'Cambia en 1 min'],
  ])('a las %s dice «%s»', async (now, left) => {
    vi.mocked(Date.now).mockReturnValue(Date.parse(now))
    await open()
    expect(host.querySelector('.sc-days__now em')!.textContent).toBe(left)
  })

  it('con la página abierta, la cuenta baja y a medianoche en París pasa al día siguiente', async () => {
    let tick = () => {}
    vi.spyOn(window, 'setInterval').mockImplementation(((run: () => void) => {
      tick = run
      return 0
    }) as never)
    await open()
    const at = async (now: string) => {
      vi.mocked(Date.now).mockReturnValue(Date.parse(now))
      await act(async () => tick())
      return host.querySelector('.sc-days__now')!.textContent
    }
    expect(await at('2026-12-29T22:45:00Z')).toContain('Cambia en 15 min')
    const tomorrow = await at('2026-12-29T23:00:00Z')
    expect(tomorrow).toContain('Hoy, miércoles 30 de diciembre')
    expect(tomorrow).toContain('Cambia en 24 h')
  })

  it('sin red lo dice y deja volver a intentarlo', async () => {
    online = false
    await open()
    expect(host.querySelector('[role="status"]')!.textContent).toContain(
      'No se pudieron cargar los días.',
    )
    online = true
    await act(async () => host.querySelector('button')!.click())
    await settle()
    expect(host.querySelector('.sc-days__now')).not.toBeNull()
  })
})

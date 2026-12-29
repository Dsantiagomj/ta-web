// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { renderToString } from 'react-dom/server'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { BonusFinder } from '@/components/almanax/BonusFinder'
import { shiftDay } from '@/lib/almanax/day'
import type { AlmanaxDay } from '@/lib/almanax/types'

import { stubNear } from './near'

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

const TODAY = '2026-12-28'
const day = (index: number): AlmanaxDay => ({
  date: shiftDay(TODAY, index),
  type: index % 2 ? 'Experiencia' : 'Botín',
  group: index % 2 ? 'xp' : 'botin',
  bonus: index % 2 ? 'Más experiencia en Astrub.' : 'Más botín en la mazmorra de los jalatós.',
  item: index === 40 ? 'Pluma de tofu' : 'Arroz',
  icon: null,
  quantity: 40,
  kamas: 2990,
})
const YEAR = Array.from({ length: 60 }, (_, index) => day(index - 1))

let root: Root | undefined
let host: HTMLElement
let asked: string[]
let answer: () => Response
let see: (selector: string) => void

beforeEach(() => {
  asked = []
  answer = () => Response.json({ days: YEAR })
  see = stubNear()
  vi.stubGlobal('fetch', async (url: string) => {
    asked.push(url)
    return answer()
  })
  host = document.body.appendChild(document.createElement('div'))
})
afterEach(() => {
  act(() => root?.unmount())
  host.remove()
  history.replaceState(null, '', location.pathname)
  vi.unstubAllGlobals()
})

async function show() {
  root = createRoot(host)
  await act(async () => root!.render(<BonusFinder today={TODAY} />))
  await act(async () => see('.ax-find'))
  await settle()
}
/** La isla llega con su propio archivo. */
const settle = () =>
  act(async () => {
    await vi.dynamicImportSettled()
    await new Promise((done) => setTimeout(done, 0))
  })
const text = () => host.textContent ?? ''
const input = () => host.querySelector<HTMLInputElement>('input[type=search]')!
const button = (name: string) =>
  [...host.querySelectorAll('button')].find((one) => one.textContent === name)!
const results = () => [...host.querySelectorAll<HTMLElement>('.ax-hits button')]
const click = (target: HTMLElement) => act(async () => target.click())
async function write(value: string) {
  const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!
  await act(async () => {
    set.call(input(), value)
    input().dispatchEvent(new Event('input', { bubbles: true }))
  })
}

describe('el buscador de bonus', () => {
  it('el servidor manda su título; lo demás se pide al acercarse, sin preguntar por la cuenta', async () => {
    host.innerHTML = renderToString(<BonusFinder today={TODAY} />)
    expect(host.querySelector('h2')!.textContent).toBe('Encuentra el bonus que esperas')
    root = createRoot(host)
    await act(async () => root!.render(<BonusFinder today={TODAY} />))
    await settle()
    expect(input()).toBeNull()
    expect(asked).toEqual([])
    await act(async () => see('.ax-find'))
    await settle()
    expect(input()).not.toBeNull()
    expect(asked).toEqual(['/api/almanax/anio'])
  })

  it('sin buscar enseña el próximo día de cada tipo, desde hoy', async () => {
    await show()
    expect(results().map((one) => one.querySelector('b')!.textContent)).toEqual([
      'Botín',
      'Experiencia',
    ])
    expect(results()[0]!.textContent).toContain('Hoy')
    expect(button('Añadir a mi calendario')).toBeUndefined()
  })

  it('busca en todo el año por lo escrito y por tipo, y abre el día', async () => {
    await show()
    await write('tofu')
    expect(results()).toHaveLength(1)
    expect(results()[0]!.textContent).toContain('En 40 días')
    await click(results()[0]!)
    expect(location.hash).toBe(`#${shiftDay(TODAY, 40)}`)

    await click(button('Experiencia'))
    expect(button('Experiencia').getAttribute('aria-pressed')).toBe('true')
    expect(text()).toContain('Ningún día coincide')
    await click(button('Quitar los filtros'))
    expect(input().value).toBe('')
    expect(button('Todos').getAttribute('aria-pressed')).toBe('true')
  })

  it('enseña unos pocos y el resto con «Ver más días»', async () => {
    await show()
    await click(button('Experiencia'))
    expect(results()).toHaveLength(9)
    await click(button('Ver más días'))
    expect(results()).toHaveLength(18)
  })

  it('baja los días encontrados como archivo de calendario', async () => {
    await show()
    const saved: Blob[] = []
    vi.spyOn(URL, 'createObjectURL').mockImplementation((blob) => {
      saved.push(blob as Blob)
      return 'blob:almanax'
    })
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {})
    await write('tofu')
    await click(button('Añadir a mi calendario'))
    expect(saved[0]!.type).toBe('text/calendar')
    const file = await saved[0]!.text()
    expect(file.match(/BEGIN:VEVENT/g)).toHaveLength(1)
    expect(file).toContain(`UID:almanax-${shiftDay(TODAY, 40)}@`)
    vi.restoreAllMocks()
  })

  it('si el año no llega lo dice y deja probar de nuevo', async () => {
    const good = answer
    answer = () => new Response(null, { status: 500 })
    await show()
    expect(text()).toContain('No se pudo cargar el buscador.')
    answer = good
    await click(button('Probar de nuevo'))
    await settle()
    expect(results()).toHaveLength(2)
  })
})

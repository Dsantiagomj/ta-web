// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { renderToString } from 'react-dom/server'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { BonusFinder } from '@/components/almanax/BonusFinder'
import { Invitation } from '@/components/almanax/Invitation'
import { usePremium } from '@/components/almanax/use-premium'
import { shiftDay } from '@/lib/almanax/day'
import { exampleSearch } from '@/lib/almanax/search'
import type { AlmanaxDay } from '@/lib/almanax/types'
import { accountChanged } from '@/lib/site/me'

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
const PAGE = Array.from({ length: 42 }, (_, index) => day(index))
const YEAR = Array.from({ length: 60 }, (_, index) => day(index - 1))

const PROPS = {
  invitation: <Invitation />,
  example: exampleSearch(PAGE),
  get: (date: string) => PAGE.find((one) => one.date === date),
  onOpen: (date: string) => onOpen(date),
}

/** El buscador como lo pone la página, que pregunta por la cuenta. */
function Finder({ today = TODAY }) {
  const [premium, refused] = usePremium()
  return <BonusFinder {...PROPS} premium={premium} today={today} onRefused={refused} />
}

let root: Root | undefined
let host: HTMLElement
let asked: string[]
let answers: Record<string, () => Response>
const onOpen = vi.fn()

const member = (premium: boolean) => () =>
  Response.json({ signedIn: true, premium, plan: premium ? 'premium' : 'free' })

beforeEach(() => {
  document.cookie = 'ta-member=1'
  asked = []
  answers = { '/api/me': member(true), '/api/almanax/anio': () => Response.json({ days: YEAR }) }
  vi.stubGlobal('fetch', async (url: string) => {
    asked.push(url)
    return answers[url]!()
  })
  host = document.body.appendChild(document.createElement('div'))
})
afterEach(() => {
  act(() => root?.unmount())
  host.remove()
  document.cookie = 'ta-member=; Max-Age=0'
  accountChanged()
  onOpen.mockReset()
  vi.unstubAllGlobals()
})

async function show() {
  root = createRoot(host)
  await act(async () => root!.render(<Finder />))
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

describe('sin Premium', () => {
  it('el servidor manda la invitación con días de verdad, sin el buscador', () => {
    host.innerHTML = renderToString(<Finder />)
    expect(host.querySelector('a[href="/premium"]')?.textContent).toBe('Ver Premium')
    expect(host.querySelector('figcaption')!.textContent).toContain('mazmorra')
    expect(results()).toHaveLength(3)
    expect(input()).toBeNull()
  })

  it('con una copia de ayer, el ejemplo empieza en hoy', () => {
    host.innerHTML = renderToString(<Finder today={shiftDay(TODAY, 1)} />)
    expect(results()).toHaveLength(3)
    expect(results()[0]!.textContent).toContain('Mañana')
  })

  it('con cuenta gratis no se pide el año, y los días de ejemplo se abren', async () => {
    answers['/api/me'] = member(false)
    await show()
    expect(asked).toEqual(['/api/me'])
    expect(input()).toBeNull()
    await click(results()[1]!)
    expect(onOpen).toHaveBeenCalledExactlyOnceWith('2026-12-30')
  })

  it('si el servidor dice que ya no hay Premium, vuelve la invitación', async () => {
    answers['/api/almanax/anio'] = () => Response.json({ error: 'x' }, { status: 403 })
    await show()
    expect(host.querySelector('a[href="/premium"]')).not.toBeNull()
    expect(input()).toBeNull()
  })
})

describe('con Premium', () => {
  it('sin buscar enseña el próximo día de cada tipo, desde hoy', async () => {
    await show()
    expect(asked).toEqual(['/api/me', '/api/almanax/anio'])
    expect(host.querySelector('a[href="/premium"]')).toBeNull()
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
    expect(onOpen).toHaveBeenCalledExactlyOnceWith(shiftDay(TODAY, 40))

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
    const good = answers['/api/almanax/anio']!
    answers['/api/almanax/anio'] = () => new Response(null, { status: 500 })
    await show()
    expect(text()).toContain('No se pudo cargar el buscador.')
    answers['/api/almanax/anio'] = good
    await click(button('Probar de nuevo'))
    await settle()
    expect(results()).toHaveLength(2)
  })
})

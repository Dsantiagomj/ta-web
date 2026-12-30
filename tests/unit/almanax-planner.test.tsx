// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { AlmanaxPage } from '@/components/almanax/AlmanaxPage'
import { overlayButtonStrings } from '@/components/game/overlay/button-strings'
import { shiftDay } from '@/lib/almanax/day'
import type { AlmanaxData, AlmanaxDay } from '@/lib/almanax/types'
import { accountChanged } from '@/lib/site/me'

import { stubNear } from './near'

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

// La lista de ofrendas en la página de verdad: los días del calendario, las tres formas
// de contar y la ventana de «Encima del juego», que es la misma lista.

const TODAY = '2026-12-28'
const ITEMS = ['Arroz', 'Toalla de playa', 'Cacharro inútil']
const day = (date: string, index: number): AlmanaxDay => ({
  date,
  type: `Bonus ${date}`,
  group: 'botin',
  bonus: `Lo que da el ${date}.`,
  item: ITEMS[index % 3]!,
  icon: null,
  quantity: 10,
  kamas: 2990,
})
const range = (from: string, count: number) =>
  Array.from({ length: count }, (_, index) => day(shiftDay(from, index), index))
const DATA: AlmanaxData = { today: TODAY, days: range(TODAY, 28), last: '2027-12-15' }

const character = (id: string, server: string | null, isDefault = false) => ({
  id,
  name: id,
  server,
  isDefault,
})
const TEAM = [
  character('Kiwi', 'Draconiros'),
  character('Lin', 'Tal Kasha', true),
  character('Nox', 'Tal Kasha'),
  character('Sin', null),
]

let root: Root | undefined
let host: HTMLElement
let asked: string[]
let month: () => Response
let profiles: object[]
let premium: boolean
let account: () => Response
let see: (selector: string) => void
const popup = { doc: null as Document | null }

beforeEach(() => {
  vi.spyOn(Date, 'now').mockReturnValue(Date.parse(`${TODAY}T12:00:00Z`))
  document.cookie = 'ta-member=1'
  localStorage.clear()
  history.replaceState(null, '', '/almanax')
  asked = []
  profiles = TEAM
  premium = false
  account = () => Response.json({ signedIn: true, premium, profiles })
  see = stubNear()
  month = () => Response.json({ days: range('2027-01-01', 31) })
  vi.stubGlobal('fetch', async (url: string) => {
    if (url === '/api/me') return account()
    if (url === '/api/almanax/anio') return Response.json({ days: DATA.days })
    asked.push(url)
    return month()
  })
  host = document.body.appendChild(document.createElement('div'))
})
afterEach(() => {
  act(() => root?.unmount())
  host.remove()
  delete document.documentElement.dataset.premium
  document.cookie = 'ta-member=; Max-Age=0'
  accountChanged()
  delete (window as { documentPictureInPicture?: unknown }).documentPictureInPicture
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

const settle = () =>
  act(async () => {
    await vi.dynamicImportSettled()
    await new Promise((done) => setTimeout(done, 0))
  })
async function show() {
  root = createRoot(host)
  await act(async () => root!.render(<AlmanaxPage data={DATA} />))
  await act(async () => see('.ax-months'))
  await settle()
  await settle()
}
const list = () => host.querySelector<HTMLElement>('.ax-list')!
const named = (scope: ParentNode, name: string) =>
  [...scope.querySelectorAll<HTMLElement>('button')].find(
    (one) => (one.getAttribute('aria-label') ?? one.textContent) === name,
  )!
async function click(target: HTMLElement) {
  await act(async () => target.click())
  await settle()
}
const radio = (scope: ParentNode, name: string) =>
  [...scope.querySelectorAll('label')].find((one) => one.textContent === name)!
    .firstElementChild as HTMLInputElement
const items = (scope: ParentNode = list()) =>
  [...scope.querySelectorAll('.ax-items li')].map(
    (one) => `${one.querySelector('b')!.textContent} ${one.querySelector('strong')!.textContent}`,
  )
const pick = (date: string) =>
  [...host.querySelectorAll<HTMLElement>('.ax-pick')].find((one) =>
    one.parentElement!.textContent!.includes(date),
  )!
async function write(input: HTMLInputElement, value: string) {
  const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!
  await act(async () => {
    set.call(input, value)
    input.dispatchEvent(new Event('input', { bubbles: true }))
  })
}

describe('los días de la lista', () => {
  it('empieza con los próximos 7, sin bajar la página, sumados por objeto', async () => {
    await show()
    expect(items()).toEqual(['Arroz × 30', 'Toalla de playa × 20', 'Cacharro inútil × 20'])
    expect(list().textContent).toContain('7 días, una ofrenda cada día')
    expect(list().querySelector('small')!.textContent).toBe('Hoy y 2 días más')
    expect(pick('2027-01-03').getAttribute('aria-pressed')).toBe('true')
    expect(pick('2027-01-04').getAttribute('aria-pressed')).toBe('false')
    expect(asked).toEqual([])
  })

  it('se quitan y se ponen en el calendario y en la ventana del día', async () => {
    await show()
    await click(named(list(), 'Quitar todos'))
    expect(list().textContent).toContain('Marca días en el calendario')
    await click(pick('2027-01-04'))
    expect(items()).toEqual(['Toalla de playa × 10'])
    expect(radio(list(), '7 días').checked).toBe(false)

    await click(host.querySelector<HTMLElement>('.ax-month__day')!)
    const dialog = host.querySelector('dialog')!
    await click(named(dialog, 'Añadir a mi lista'))
    expect(items()).toEqual(['Arroz × 10', 'Toalla de playa × 10'])
    await click(named(dialog, 'Quitar de mi lista'))
    expect(items()).toEqual(['Toalla de playa × 10'])
  })

  it('con 30 días pide el mes que falta, y si no llega se puede pedir de nuevo', async () => {
    const good = month
    month = () => new Response(null, { status: 500 })
    await show()
    await click(radio(list(), '30 días'))
    expect(asked).toEqual(['/api/almanax/2027-01'])
    expect(list().textContent).toContain('Faltan días por cargar.')
    month = good
    await click(named(list(), 'Probar de nuevo'))
    expect(list().textContent).not.toContain('Faltan días por cargar.')
    expect(items()[0]).toBe('Arroz × 110')
  })
})

describe('las tres formas de contar', () => {
  it('un servidor: una ofrenda por cada personaje de la cuenta en él', async () => {
    await show()
    await click(radio(list(), 'Hoy'))
    await click(radio(list(), 'Un servidor'))
    expect(items()).toEqual(['Arroz × 20'])
    const select = list().querySelector('select')!
    expect([...select.options].map((one) => one.textContent)).toEqual([
      'Tal Kasha, 2 personajes',
      'Draconiros, un personaje',
    ])
    await act(async () => {
      select.value = 'Draconiros'
      select.dispatchEvent(new Event('change', { bubbles: true }))
    })
    expect(items()).toEqual(['Arroz × 10'])
  })

  it('sin personajes con servidor lo dice y lleva a ponerlo', async () => {
    profiles = [character('Sin', null, true)]
    await show()
    await click(radio(list(), 'Un servidor'))
    expect(list().querySelector('a')!.getAttribute('href')).toBe('/cuenta/personaje')
    expect(items()[0]).toBe('Arroz × 30')
  })

  it('sin sesión lo dice y lleva a entrar, y lo demás funciona igual', async () => {
    document.cookie = 'ta-member=; Max-Age=0'
    accountChanged()
    await show()
    expect(items()[0]).toBe('Arroz × 30')
    await click(radio(list(), 'Un servidor'))
    expect(list().textContent).toContain('Para contar tus personajes, entra con tu cuenta.')
    expect(list().querySelector('a')!.getAttribute('href')).toBe('/entrar?next=%2Falmanax')
  })

  it('libre: 40 ofrendas aunque la cuenta tenga menos personajes, y se queda guardado', async () => {
    await show()
    await click(radio(list(), 'Hoy'))
    await click(radio(list(), 'Otra cantidad'))
    const input = list().querySelector<HTMLInputElement>('.ax-count input')!
    await write(input, '40')
    expect(items()).toEqual(['Arroz × 400'])
    // A medio escribir no se pierde la cuenta, y lo que no es un número no entra.
    await write(input, '')
    expect(items()).toEqual(['Arroz × 400'])
    await write(input, '4x')
    expect(input.value).toBe('')
    await click(named(list(), 'Una ofrenda más'))
    expect(input.value).toBe('41')

    act(() => root!.unmount())
    await show()
    expect(items()).toEqual(['Arroz × 410'])
  })
})

describe('encima del juego', () => {
  it('sin Premium no sale su botón', async () => {
    await show()
    expect(items()).not.toEqual([])
    expect(list().querySelector('.enc-open')).toBeNull()
  })

  it('si /api/me no responde, la pista del navegador no basta', async () => {
    document.documentElement.dataset.premium = ''
    account = () => new Response(null, { status: 500 })
    await show()
    expect(items()).not.toEqual([])
    expect(list().querySelector('.enc-open')).toBeNull()
  })

  it('abre la misma lista: copia al pulsar una fila, y lo que cambia cambia en las dos', async () => {
    premium = true
    const pip = document.implementation.createHTMLDocument('')
    popup.doc = pip
    const writeText = vi.fn(async () => {})
    const requestWindow = vi.fn(async () => ({
      document: pip,
      closed: false,
      innerHeight: 440,
      focus: vi.fn(),
      close: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      navigator: { clipboard: { writeText } },
    }))
    ;(window as { documentPictureInPicture?: unknown }).documentPictureInPicture = { requestWindow }
    await show()
    await click(list().querySelector<HTMLElement>('.enc-open')!)
    expect(pip.title).toBe(overlayButtonStrings.windowTitle('Almanax'))
    expect(items(pip)).toEqual(items())

    await click(pip.querySelector<HTMLElement>('.ax-items button')!)
    expect(writeText).toHaveBeenCalledExactlyOnceWith('Arroz')
    expect(pip.body.textContent).toContain('Copiado: Arroz')

    await click(radio(pip, 'Un servidor'))
    expect(items(pip)[0]).toBe('Arroz × 60')
    expect(items()).toEqual(items(pip))

    await click(named(pip, 'Ajustes de la ventana'))
    await click(radio(pip, 'Hoy'))
    expect(items()).toEqual(['Arroz × 20'])
  })
})

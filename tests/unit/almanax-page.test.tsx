// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot, hydrateRoot, type Root } from 'react-dom/client'
import { renderToString } from 'react-dom/server'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { AlmanaxPage } from '@/components/almanax/AlmanaxPage'
import { shiftDay } from '@/lib/almanax/day'
import type { AlmanaxData, AlmanaxDay } from '@/lib/almanax/types'
import { accountChanged } from '@/lib/site/me'

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

const day = (date: string): AlmanaxDay => ({
  date,
  type: `Bonus ${date}`,
  group: 'botin',
  bonus: `Lo que da el ${date}.`,
  item: 'Arroz',
  icon: null,
  quantity: 40,
  kamas: 2990,
})
const range = (from: string, count: number) =>
  Array.from({ length: count }, (_, index) => day(shiftDay(from, index)))
// El 28 de diciembre de 2026 es lunes; la página lleva hasta el 7 de febrero.
const DATA: AlmanaxData = {
  today: '2026-12-28',
  days: range('2026-12-28', 42),
  last: '2027-12-15',
}

let root: Root | undefined
let host: HTMLElement
let asked: string[]
let answer: () => Response

beforeEach(() => {
  vi.useFakeTimers({ now: Date.parse('2026-12-28T12:00:00Z') })
  history.replaceState(null, '', '/almanax')
  host = document.body.appendChild(document.createElement('div'))
  asked = []
  answer = () => Response.json({ days: range('2027-02-01', 28) })
  vi.stubGlobal('fetch', async (url: string) => {
    asked.push(url)
    return answer()
  })
})
afterEach(() => {
  act(() => root?.unmount())
  host.remove()
  vi.useRealTimers()
  vi.unstubAllGlobals()
  vi.unstubAllEnvs()
})

const scroll = () => act(async () => window.dispatchEvent(new Event('scroll')))
/** La página, con el calendario que responde si ya se bajó. */
async function show(data = DATA, { scrolled = true } = {}) {
  root = createRoot(host)
  await act(async () => root!.render(<AlmanaxPage data={data} />))
  if (scrolled) await scroll()
  await settle()
}
/** La ventana del día llega con su propio archivo. */
const settle = () =>
  act(async () => {
    await vi.dynamicImportSettled()
    await vi.advanceTimersByTimeAsync(0)
  })
const type = () => host.querySelector('.ax-today__type')?.textContent
const button = (name: string) =>
  [...host.querySelectorAll('button')].find(
    (one) => (one.getAttribute('aria-label') ?? one.textContent) === name,
  )!
async function click(target: HTMLElement) {
  await act(async () => target.click())
  await settle()
}
const cell = (date: string) =>
  [...host.querySelectorAll<HTMLElement>('.ax-month__day')].find((one) =>
    one.getAttribute('aria-label')?.includes(`Bonus ${date}`),
  )
const dialog = () => host.querySelector('dialog')!

describe('hoy', () => {
  it('enseña el bonus, la ofrenda y lo que queda del día en la hora de quien mira', async () => {
    await show()
    expect(type()).toBe('Bonus 2026-12-28')
    expect(host.querySelector('.ax-offer')!.textContent).toContain('40 × Arroz')
    expect(host.querySelector('.ax-offer')!.textContent).toContain('Hasta 2.990 kamas')
    // Son las 12:00 en UTC y París cambia a las 23:00.
    expect(host.querySelector('.ax-clock')!.textContent).toContain('dentro de 11 h 0 min')
    expect(host.querySelector('.ax-clock')!.textContent).toContain('Después: Bonus 2026-12-29.')
  })

  it('una copia de ayer se hidrata con su día y pasa al de hoy, sin avisos de React', async () => {
    const view = <AlmanaxPage data={DATA} />
    host.innerHTML = renderToString(view)
    expect(type()).toBe('Bonus 2026-12-28')
    vi.setSystemTime(Date.parse('2026-12-29T08:00:00Z'))
    const wrong = vi.spyOn(console, 'error').mockImplementation(() => {})
    await act(async () => {
      root = hydrateRoot(host, view)
    })
    expect(type()).toBe('Bonus 2026-12-29')
    expect(wrong).not.toHaveBeenCalled()
    wrong.mockRestore()
  })

  it('con la página abierta, cambia a medianoche en París', async () => {
    vi.setSystemTime(Date.parse('2026-12-28T22:59:30Z'))
    await show()
    expect(type()).toBe('Bonus 2026-12-28')
    await act(async () => vi.advanceTimersByTimeAsync(30_000))
    expect(type()).toBe('Bonus 2026-12-29')
  })

  it('con el reloj mal puesto se queda con el día de la página', async () => {
    vi.setSystemTime(Date.parse('2020-01-01T12:00:00Z'))
    await show()
    expect(type()).toBe('Bonus 2026-12-28')
  })

  it('sin datos lo dice y no enseña ni los próximos días ni el calendario', async () => {
    await show({ today: '2026-12-28', days: [], last: null })
    expect(host.textContent).toContain('El Almanax de hoy no está disponible ahora mismo.')
    expect(host.querySelectorAll('.ax-days, .ax-month, dialog')).toHaveLength(0)
  })
})

describe('copiar', () => {
  it.each([
    ['copia', async () => {}, 'Copiado: /travel -4,-24', 'Copiado: Arroz'],
    [
      'sin permiso dice qué hacer',
      () => Promise.reject(new Error('no')),
      'Escribe /travel',
      'Busca «Arroz» en el juego',
    ],
  ])('%s el sitio y el objeto de la ofrenda', async (_, writeText, place, item) => {
    const write = vi.spyOn(navigator.clipboard, 'writeText').mockImplementation(writeText)
    await show()
    await click(button('[-4,-24], copiar /travel -4,-24'))
    expect(write).toHaveBeenCalledExactlyOnceWith('/travel -4,-24')
    expect(document.body.textContent).toContain(place)
    await click(button('Copiar Arroz'))
    expect(write).toHaveBeenLastCalledWith('Arroz')
    expect(document.body.textContent).toContain(item)
    write.mockRestore()
  })

  it('cada tarjeta de los próximos días y cada día del calendario, sin abrir su ventana', async () => {
    const write = vi.spyOn(navigator.clipboard, 'writeText').mockResolvedValue()
    await show()
    const inDays = [...host.querySelectorAll('.ax-days li')].map((one) =>
      one.querySelector<HTMLElement>('.ax-copy'),
    )
    expect(inDays.map((one) => one?.getAttribute('aria-label'))).toEqual(
      Array(7).fill('Copiar Arroz'),
    )
    await click(inDays[2]!)
    expect(write).toHaveBeenCalledExactlyOnceWith('Arroz')
    expect(document.body.textContent).toContain('Copiado: Arroz')
    expect(host.querySelectorAll('.ax-month .ax-copy')).toHaveLength(35)
    await click(button('Copiar Arroz, viernes 8 de enero'))
    expect(write).toHaveBeenCalledTimes(2)
    expect(host.querySelector('dialog[open]')).toBeNull()
    expect(location.hash).toBe('')
    write.mockRestore()
  })

  it('en el calendario del servidor copia una sola vez y no pierde el foco', async () => {
    const write = vi.spyOn(navigator.clipboard, 'writeText').mockResolvedValue()
    const page = <AlmanaxPage data={DATA} />
    host.innerHTML = renderToString(page)
    await act(async () => {
      root = hydrateRoot(host, page)
    })
    await click(button('Copiar Arroz, viernes 8 de enero'))
    await settle()
    expect(write).toHaveBeenCalledExactlyOnceWith('Arroz')
    expect(document.activeElement).toBe(button('Copiar Arroz, viernes 8 de enero'))
    expect(host.querySelector('dialog[open]')).toBeNull()
    write.mockRestore()
  })
})

describe('los próximos días y el calendario', () => {
  it('van los siete que siguen a hoy', async () => {
    await show()
    const next = [...host.querySelectorAll('.ax-days li')].map((one) => one.textContent)
    expect(next).toHaveLength(7)
    expect(next[0]).toContain('Mañana')
    expect(next[6]).toContain('Bonus 2027-01-04')
  })

  it('el mes en curso no pide nada; el siguiente que falta se pide una vez', async () => {
    await show()
    expect(host.querySelectorAll('.ax-month__day')).toHaveLength(35)
    expect(cell('2026-12-28')!.getAttribute('aria-current')).toBe('date')
    expect(button('Mes anterior').hasAttribute('disabled')).toBe(true)
    expect(asked).toEqual([])
    await click(button('Mes siguiente'))
    expect(host.querySelector('h3')!.textContent).toBe('Enero de 2027')
    await click(button('Mes siguiente'))
    expect(host.querySelector('h3')!.textContent).toBe('Febrero de 2027')
    expect(cell('2027-02-28')).toBeDefined()
    await click(button('Mes anterior'))
    await click(button('Mes siguiente'))
    expect(asked).toEqual(['/api/almanax/2027-01', '/api/almanax/2027-02'])
  })

  it('si un mes no llega, lo dice y se puede pedir de nuevo', async () => {
    await show()
    answer = () => new Response(null, { status: 500 })
    await click(button('Mes siguiente'))
    expect(host.textContent).toContain('No se pudo cargar este mes.')
    answer = () => Response.json({ days: range('2027-01-01', 31) })
    await click(button('Probar de nuevo'))
    expect(host.textContent).not.toContain('No se pudo cargar este mes.')
    expect(cell('2027-01-31')).toBeDefined()
  })
})

describe('el calendario del servidor', () => {
  const page = <AlmanaxPage data={DATA} />

  it('lleva el mes en curso; al bajar la página, el navegador pone en su sitio uno igual que responde', async () => {
    host.innerHTML = renderToString(page)
    await act(async () => {
      root = hydrateRoot(host, page)
    })
    await settle()
    const painted = host.querySelector('.ax-cal')!
    expect(painted.querySelectorAll('.ax-month__day')).toHaveLength(35)
    const html = painted.outerHTML
    await scroll()
    await settle()
    expect(host.querySelector('.ax-cal')).not.toBe(painted)
    expect(host.querySelector('.ax-cal')!.outerHTML).toBe(html)
    await click(cell('2026-12-30')!)
    expect(dialog().textContent).toContain('Lo que da el 2026-12-30.')
  })

  it('lo que se pulsa antes de que llegue el que responde no se pierde', async () => {
    host.innerHTML = renderToString(page)
    await act(async () => {
      root = hydrateRoot(host, page)
    })
    await click(cell('2027-01-08')!)
    expect(dialog().open).toBe(true)
    expect(dialog().textContent).toContain('Lo que da el 2027-01-08.')
  })

  it('sin días no sale', () => {
    host.innerHTML = renderToString(
      <AlmanaxPage data={{ today: '2026-12-28', days: [], last: null }} />,
    )
    expect(host.querySelector('.ax-cal')).toBeNull()
  })
})

describe('un día', () => {
  it('se abre desde los próximos días sin bajar la página', async () => {
    await show(DATA, { scrolled: false })
    await click(host.querySelector<HTMLElement>('.ax-days button')!)
    expect(dialog().open).toBe(true)
    expect(dialog().textContent).toContain('Lo que da el 2026-12-29.')
  })

  it('se abre con su enlace, pasa al siguiente y al cerrar lo quita', async () => {
    await show()
    await click(cell('2026-12-28')!)
    expect(dialog().open).toBe(true)
    expect(dialog().textContent).toContain('Lo que da el 2026-12-28.')
    expect(location.hash).toBe('#2026-12-28')
    expect(button('Día anterior').hasAttribute('disabled')).toBe(true)
    await click(button('Día siguiente'))
    expect(dialog().textContent).toContain('Lo que da el 2026-12-29.')
    expect(dialog().textContent).toContain('mañana')
    expect(location.hash).toBe('#2026-12-29')
    await click(button('Cerrar'))
    expect(dialog().open).toBe(false)
    expect(location.hash).toBe('')
  })

  it('al llegar con un día en la dirección lo abre, y pide su mes si falta', async () => {
    history.replaceState(null, '', '/almanax#2027-02-20')
    await show()
    await settle()
    expect(asked).toEqual(['/api/almanax/2027-02'])
    expect(dialog().open).toBe(true)
    expect(dialog().textContent).toContain('Lo que da el 2027-02-20.')
  })

  it.each(['2026-12-27', '2028-01-01', '2027-02-30', 'contenido'])(
    'una dirección que no es de un día que se sabe (#%s) no abre nada',
    async (hash) => {
      history.replaceState(null, '', `/almanax#${hash}`)
      await show()
      await settle()
      expect(dialog()).toBeNull()
      expect(asked).toEqual([])
    },
  )
})

describe('el buscador de Premium', () => {
  it('va entre los próximos días y el calendario, con un acceso en la cabecera', () => {
    vi.stubEnv('MEMBERS_ENABLED', '1')
    host.innerHTML = renderToString(<AlmanaxPage data={DATA} />)
    const sections = [...host.querySelectorAll('section')].map((one) =>
      one.className.split(' ').at(-1),
    )
    expect(sections.indexOf('ax-find')).toBe(sections.indexOf('ax-next') + 1)
    const access = host.querySelector<HTMLAnchorElement>('.ax-today a')!
    expect(access.getAttribute('href')).toBe(`#${host.querySelector('.ax-find')!.id}`)
    expect(access.textContent).toContain('Premium')
  })

  it('con Premium va debajo del calendario, que queda en el sitio de los próximos días', async () => {
    vi.stubEnv('MEMBERS_ENABLED', '1')
    document.cookie = 'ta-member=1'
    answer = () =>
      Response.json({ signedIn: true, premium: true, plan: 'premium', profiles: [], days: [] })
    await show()
    const body = host.querySelector('.ax-body')!
    expect(body.getAttribute('data-premium')).toBe('true')
    expect([...body.children].map((one) => one.className.split(' ').at(-1))).toEqual([
      'ax-next',
      'ax-months',
      'ax-find',
    ])
    expect(host.querySelector('.ax-below')!.getAttribute('href')).toBe('#buscar-bonus')
    document.cookie = 'ta-member=; Max-Age=0'
    accountChanged()
  })

  it.each([
    ['con las cuentas cerradas', '', DATA],
    ['sin días', '1', { ...DATA, days: [], last: null }],
  ])('no sale %s', (_, members, data) => {
    vi.stubEnv('MEMBERS_ENABLED', members)
    host.innerHTML = renderToString(<AlmanaxPage data={data} />)
    expect(host.querySelector('.ax-find')).toBeNull()
    expect(host.querySelector('.ax-access')).toBeNull()
  })
})

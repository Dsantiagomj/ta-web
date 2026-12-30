// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { cities } from '@/components/achievement/metalogros-cities'
import { find, type Find } from '@/components/achievement/metalogros-find'
import type { ZoneMap } from '@/components/achievement/metalogros-map'
import { zones as startZones, type Zones } from '@/components/achievement/metalogros-zones'
import type { IndexSearchData } from '@/lib/achievements/metalogros-search'

import { achievement, indexMarkup, pending, zone } from './metalogros-fixture'

// Lo que hacen el buscador, el nivel y la zona abierta de /metalogros con el marcado del servidor
// (docs/agents/design/achievements-dofus.md, Metalogros index). El mapa es de mentira: aquí se mira
// qué se le pide; cómo vuela, en world-map-camera.test.ts y en la E2E.

const frigost = Array.from({ length: 9 }, (_, i) =>
  achievement(`Hielo ${i}`, { levels: i < 6 ? [60, 90] : [120, 150] }),
)
const ranks = Array.from({ length: 10 }, (_, i) =>
  achievement(`Rango ${i}`, {
    levels: [60, 90],
    cities: (['bonta', 'brakmar'] as const).map((city) => ({
      city,
      meta: 'Misiones 1 a 10',
      quests: [{ number: 1, title: `De ${city} ${i}`, href: `/${city}-${i}` }],
    })),
  }),
)
const view = [
  zone('Astrub', [
    achievement('Un ciudadano modelo', { levels: [15, 25] }),
    achievement('La ocasión hace al ladrón', { levels: [60, 80], stops: '6000,3900' }),
    pending('La gran biblioteca'),
  ]),
  zone('Frigost', frigost, {
    guides: [
      { name: 'Queso de inverluza', href: '/queso', level: 100 },
      { name: 'La siega', href: '/siega', level: 70 },
    ],
  }),
  zone('Cania', [achievement('Caniablanca', { levels: [160, 170] })], { aliases: ['caniia'] }),
]
const alignment = [zone('Alineamiento', ranks, { cities: true })]
const search: IndexSearchData = {
  z: [
    ['Astrub', 'astrub', '3 logros'],
    ['Frigost', 'frigost', '9 logros'],
    ['Cania', 'cania', '1 logro'],
  ],
  a: [
    ['Un ciudadano modelo', 'Astrub', '/un-ciudadano-modelo', 2],
    ['La gran biblioteca', 'Astrub', '', 1, 1],
    ['Hielo 7', 'Frigost', '/hielo-7', 2],
  ],
  q: [['Esto hace aguas', 1, 2]],
}

const $ = <T extends Element = HTMLElement>(selector: string) =>
  document.querySelector<T>(selector)!
const names = (selector: string) =>
  [...document.querySelectorAll<HTMLElement>(selector)]
    .filter((node) => !node.closest('[hidden]'))
    .map((node) => node.querySelector('b')!.textContent)

const map = {
  view: [0, 0, 1],
  open: vi.fn(),
  close: vi.fn(),
  light: vi.fn(),
  stops: vi.fn(),
  city: vi.fn(),
  follow: vi.fn(),
  fade: vi.fn(),
  start: vi.fn(),
  stop: vi.fn(),
} satisfies ZoneMap
let finder: Find
let opened: Zones
let stopCities = () => {}

function start(hash = '', list = view) {
  history.replaceState(null, '', `/metalogros${hash}`)
  document.body.innerHTML = indexMarkup(list, search)
  const root = $('.wm')
  finder = find(root, map)
  stopCities = cities(root, map)
  opened = startZones(root, map, {
    changed: finder.zone,
    searching: () => finder.searching,
    returned: finder.restore,
  })
}
const type = (selector: string, value: string) => {
  const input = $<HTMLInputElement>(selector)
  input.value = value
  input.dispatchEvent(new Event('input', { bubbles: true }))
}
const pickBand = (scope: string, value: string) => {
  const input = $<HTMLInputElement>(`${scope} input[value="${value}"]`)
  input.checked = true
  input.dispatchEvent(new Event('change', { bubbles: true }))
}

beforeEach(() => {
  vi.clearAllMocks()
  sessionStorage.clear()
  vi.stubGlobal('scrollTo', vi.fn())
})
afterEach(() => {
  opened.stop()
  stopCities()
  finder.stop()
  vi.unstubAllGlobals()
  document.body.innerHTML = ''
})

describe('la zona abierta', () => {
  it('elegirla la abre, la deja en la URL y lleva el foco a su título', () => {
    start()
    $('.wm-row[data-zone="astrub"]').click()
    expect(location.hash).toBe('#astrub')
    expect($('.wm').dataset.open).toBe('astrub')
    expect(names('.wm-zone[data-on] .wm-goal')).toHaveLength(3)
    expect(document.activeElement?.textContent).toBe('Astrub')
    expect(map.open).toHaveBeenCalledWith('astrub', { still: false })
  })

  it('«Todas las zonas» y Escape la cierran; el foco vuelve a su fila', () => {
    start('#astrub')
    $('.wm__back').click()
    expect(location.hash).toBe('')
    expect($('.wm').dataset.open).toBeUndefined()
    expect(document.activeElement).toBe($('.wm-row[data-zone="astrub"]'))
    expect(map.close).toHaveBeenCalledWith('astrub')
    $('.wm-pin[data-zone="cania"]').click()
    expect($('.wm').dataset.open).toBe('cania')
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
    expect($('.wm').dataset.open).toBeUndefined()
  })

  it('al llegar con el ancla se abre ya, sin vuelo; la vieja pasa a la de ahora', () => {
    start('#caniia')
    expect(map.open).toHaveBeenCalledWith('cania', { still: true })
    expect(location.hash).toBe('#cania')
  })

  it('un ancla que no es de una zona no abre nada', () => {
    start('#contenido')
    expect($('.wm').dataset.open).toBeUndefined()
  })

  it('«Ver en el mapa» deja puestas las paradas del logro, y se quita al repetir', () => {
    start('#astrub')
    const button = $('.wm-goal__map')
    button.click()
    expect(button.getAttribute('aria-pressed')).toBe('true')
    expect(map.stops).toHaveBeenLastCalledWith(button.parentElement)
    button.click()
    expect(button.getAttribute('aria-pressed')).toBe('false')
    expect(map.stops).toHaveBeenLastCalledWith(null)
  })
})

describe('el buscador', () => {
  it('cambia la lista por los resultados: zonas, logros y misiones, con su enlace', async () => {
    start()
    type('#metalogros-q', 'aguas')
    await vi.waitFor(() => expect(names('.wm-result')).toEqual(['Esto hace aguas']))
    expect(finder.searching).toBe(true)
    expect($('.wm-result').getAttribute('href')).toBe('/hielo-7')
    expect($('.wm-result small').textContent).toBe('En «Hielo 7», Frigost')
    // En el mapa solo queda encendida su zona.
    const keep = map.fade.mock.lastCall![0]!
    expect(['astrub', 'frigost'].map(keep)).toEqual([false, true])
  })

  it('un logro en preparación sale sin enlace', async () => {
    start()
    type('#metalogros-q', 'biblioteca')
    await vi.waitFor(() => expect(names('.wm-result')).toEqual(['La gran biblioteca']))
    expect($('.wm-result').tagName).toBe('DIV')
    expect($('.wm-result').textContent).toContain('En preparación')
  })

  it('sin resultados lo dice, y la × lo borra todo y devuelve las zonas', async () => {
    start()
    type('#metalogros-q', 'zzzz')
    await vi.waitFor(() => expect($('.wm__results .wm-none')).not.toBeNull())
    expect($('#metalogros-st').textContent).toContain('zzzz')
    $('.wm__find .wm-search__x').click()
    expect($('.wm__results').hidden).toBe(true)
    expect(finder.searching).toBe(false)
    expect(map.fade).toHaveBeenLastCalledWith(null)
  })

  it('un resultado que es una zona la abre', async () => {
    start()
    type('#metalogros-q', 'cania')
    await vi.waitFor(() => expect($('.wm-result[href="#cania"]')).not.toBeNull())
    $('.wm-result[href="#cania"]').click()
    expect($('.wm').dataset.open).toBe('cania')
  })
})

describe('el nivel', () => {
  it('fuera deja las zonas con algún logro que empiece ahí, y dice cuántos', () => {
    start()
    pickBand('.wm__find', '51-100')
    expect(names('.wm-row')).toEqual(['Astrub', 'Frigost'])
    expect($('.wm-row[data-zone="frigost"] .wm-row__m').textContent).toBe(
      '6 logros · Nivel 51 a 100',
    )
    pickBand('.wm__find', '')
    expect(names('.wm-row')).toEqual(['Astrub', 'Frigost', 'Cania'])
    expect($('.wm-row[data-zone="frigost"] .wm-row__m').textContent).toBe('9 logros')
  })

  it('es el mismo dentro: solo lleva los tramos de la zona, y «Todos» lo quita sin otra acción', () => {
    start()
    pickBand('.wm__find', '51-100')
    $('.wm-row[data-zone="frigost"]').click()
    expect($('.wm__tools').hidden).toBe(false)
    expect($('.wm__tools').nextElementSibling).toBe($('#frigost .wm-goals'))
    expect(names('#frigost .wm-goal')).toHaveLength(6)
    const off = [...document.querySelectorAll<HTMLInputElement>('.wm__tools input[type=radio]')]
      .filter((input) => input.disabled)
      .map((input) => input.value)
    expect(off).toEqual(['1-50', '151-199', '200-200'])
    pickBand('.wm__tools', '')
    expect(names('#frigost .wm-goal')).toHaveLength(9)
    // Y al salir, la lista tampoco está filtrada.
    $('.wm__back').click()
    expect(names('.wm-row')).toHaveLength(3)
  })

  it('una zona con pocos logros no lleva ni buscador ni nivel, y los enseña todos', () => {
    start()
    pickBand('.wm__find', '51-100')
    $('.wm-row[data-zone="astrub"]').click()
    expect($('.wm__tools').hidden).toBe(true)
    expect(names('#astrub .wm-goal')).toHaveLength(3)
  })

  it('al volver de un logro se restaura con el que se salió', () => {
    start()
    pickBand('.wm__find', '101-150')
    vi.spyOn(document, 'referrer', 'get').mockReturnValue(`${location.origin}/hielo-7`)
    opened.stop()
    finder.stop()
    start('#frigost')
    expect(names('#frigost .wm-goal')).toEqual(['Hielo 6', 'Hielo 7', 'Hielo 8'])
    expect($('[data-back]').textContent).toContain('Hielo 7')
    vi.restoreAllMocks()
  })
})

describe('Alineamiento', () => {
  const chosen = () => $<HTMLInputElement>('.wm-cities input:checked').value
  const CITY = 'ta-web:metalogros-ciudad'

  it('el mapa va a la ciudad que se elige, con quien la representa', () => {
    start('#alineamiento', alignment)
    expect(map.city).toHaveBeenLastCalledWith('bonta', '/img/metalogros/figura-bonta.webp')
    $('.wm-cities input[value="brakmar"]').click()
    expect(map.city).toHaveBeenLastCalledWith('brakmar', '/img/metalogros/figura-brakmar.webp')
  })

  it('vuelve a la que se eligió en esta visita', () => {
    sessionStorage.setItem(CITY, 'brakmar')
    start('#alineamiento', alignment)
    expect(chosen()).toBe('brakmar')
    expect(map.city).toHaveBeenLastCalledWith('brakmar', expect.any(String))
  })

  it('son rangos en orden: ni buscador ni nivel, y elegir ciudad no filtra nada', () => {
    start('#alineamiento', alignment)
    expect(document.querySelector('.wm-zone[data-on] .wm-search')).toBeNull()
    $('.wm-cities input[value="brakmar"]').click()
    expect(sessionStorage.getItem('ta-web:metalogros-nivel')).toBeNull()
    expect(names('.wm-zone[data-on] .wm-goal')).toHaveLength(10)
  })

  it('al volver de una misión, su rango desplegado y su ciudad', () => {
    vi.spyOn(document, 'referrer', 'get').mockReturnValue(`${location.origin}/brakmar-4`)
    start('#alineamiento', alignment)
    expect($('[data-back]').textContent).toContain('Rango 4')
    expect($<HTMLDetailsElement>('[data-back] details').open).toBe(true)
    expect(chosen()).toBe('brakmar')
    vi.restoreAllMocks()
  })
})

describe('el buscador de una zona con muchos logros', () => {
  it('filtra por logro y por misión, y dice por cuál', async () => {
    start('#frigost')
    type('#metalogros-qz', 'aguas')
    await vi.waitFor(() => expect(names('#frigost .wm-goal')).toEqual(['Hielo 7']))
    expect($('#frigost .wm-goal:not([hidden]) .wm-goal__by').textContent).toContain(
      'Esto hace aguas',
    )
    type('#metalogros-qz', 'zzzz')
    await vi.waitFor(() => expect(names('#frigost .wm-goal')).toEqual([]))
    expect($('#frigost .wm-none').textContent).not.toBe('')
    $('.wm__tools .wm-search__x').click()
    expect(names('#frigost .wm-goal')).toHaveLength(9)
  })

  it('las guías que no son de un logro se buscan y se filtran con ellos', async () => {
    const guides = () =>
      [...document.querySelectorAll<HTMLElement>('#frigost .wm-more li')]
        .filter((row) => !row.closest('[hidden]'))
        .map((row) => row.textContent)
    start('#frigost')
    expect(guides()).toHaveLength(2)
    pickBand('#frigost', '51-100')
    expect(guides()).toHaveLength(2)
    pickBand('#frigost', '101-150')
    expect(guides()).toEqual([])
    expect($('#frigost .wm-more').hidden).toBe(true)
    pickBand('#frigost', '')
    type('#metalogros-qz', 'queso')
    await vi.waitFor(() => expect(guides()).toEqual(['Queso de inverluza']))
    expect($('#frigost .wm-none').textContent).toBe('')
  })

  it('Escape borra lo escrito antes de cerrar la zona', async () => {
    start('#frigost')
    type('#metalogros-qz', 'aguas')
    const input = $<HTMLInputElement>('#metalogros-qz')
    input.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }),
    )
    expect(input.value).toBe('')
    expect($('.wm').dataset.open).toBe('frigost')
  })
})

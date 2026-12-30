// @vitest-environment happy-dom
import { describe, expect, it } from 'vitest'

import type { IndexZone } from '@/lib/achievements/metalogros'

import { achievement, indexMarkup, pending, zone } from './metalogros-fixture'

// Lo que sale del servidor en /metalogros (DESIGN.md, Metalogros index components): el mapa con el
// personaje de cada zona, la lista de zonas y los logros de cada una. Sin JavaScript se lee entero:
// la lista enlaza a cada zona, que va debajo.

const render = (zones: IndexZone[]) =>
  new DOMParser().parseFromString(indexMarkup(zones), 'text/html')

const guides = (count: number) =>
  Array.from({ length: count }, (_, index) => ({
    name: `Guía ${index + 1}`,
    href: `/guia-${index + 1}`,
  }))

describe('la lista de zonas y el mapa', () => {
  const doc = render([
    zone('Astrub', [achievement('Uno')], {
      count: '7 logros',
      levels: [12, 40],
      aliases: ['astrb'],
    }),
    zone('Misiones de templo', [], { off: true, preparing: true, count: '' }),
    zone('Selocalipsis', [achievement('Dos')]),
  ])

  it('cada zona enlaza a la suya, con sus logros y sus niveles', () => {
    const row = doc.querySelector('.wm-row[data-zone="astrub"]')!
    expect(row.getAttribute('href')).toBe('#astrub')
    expect(row.querySelector('b')!.textContent).toBe('Astrub')
    expect(row.querySelector('small')!.textContent).toBe('7 logros · Nivel 12 a 40')
    expect(row.getAttribute('data-aliases')).toBe('astrb')
    expect(doc.getElementById('astrub')).not.toBeNull()
  })

  it('una sin nada publicado se ve «En preparación», sin enlace, y no está en el mapa', () => {
    const row = doc.querySelector('.wm-row--off')!
    expect(row.tagName).toBe('DIV')
    expect(row.getAttribute('aria-disabled')).toBe('true')
    expect(row.textContent).toBe('Misiones de temploEn preparación')
    expect(doc.getElementById('misiones-de-templo')).toBeNull()
    expect(doc.querySelectorAll('.wm-pin')).toHaveLength(2)
  })

  it('el mapa repite la lista: fuera del tabulador y del lector de pantalla', () => {
    const pin = doc.querySelector('.wm-pin[data-zone="astrub"]')!
    expect(pin.getAttribute('tabindex')).toBe('-1')
    expect(pin.closest('[aria-hidden="true"]')).not.toBeNull()
    expect(pin.hasAttribute('data-portal')).toBe(false)
    // La que tiene mundo propio, sobre su portal.
    expect(
      doc.querySelector('.wm-pin[data-zone="selocalipsis"]')!.hasAttribute('data-portal'),
    ).toBe(true)
  })

  it('no vende Premium: el sitio de «Juegas con …» sale vacío para todos', () => {
    expect(doc.querySelector('.mt-who')!.childElementCount).toBe(0)
    expect(doc.querySelector('main')!.textContent).not.toMatch(/Premium/)
  })
})

describe('los logros de una zona', () => {
  const doc = render([
    zone('Astrub', [
      achievement('Un ciudadano modelo', {
        meta: '3 misiones · Nivel 15 a 25',
        levels: [15, 25],
        rows: '208 209,210',
        stops: '6000,3900',
      }),
      achievement('Vivo o muerto', { rows: '5', more: true }),
      pending('La gran biblioteca'),
    ]),
  ])
  const goals = [...doc.querySelectorAll<HTMLElement>('#astrub .wm-goal')]

  it('la fila entera es el enlace; la de En preparación no enlaza', () => {
    expect(goals.map((goal) => goal.querySelector('b')!.textContent)).toEqual([
      'Un ciudadano modelo',
      'Vivo o muerto',
      'La gran biblioteca',
    ])
    expect(goals[0]!.querySelector('a')!.getAttribute('href')).toBe('/un-ciudadano-modelo')
    expect(goals[0]!.querySelector('small')!.textContent).toBe('3 misiones · Nivel 15 a 25')
    expect(goals[2]!.querySelector('a')).toBeNull()
    expect(goals[2]!.dataset.off).toBe('')
    expect(goals[2]!.querySelector('small')!.textContent).toBe('En preparación')
  })

  // Son del logro, no de un miembro: la página es pública y sale igual para todos.
  it('lleva las misiones de su logro, si pide algo más que ellas, su nivel y sus paradas', () => {
    const links = goals.map((goal) => goal.querySelector('a'))
    expect(links.map((link) => link?.dataset.logro)).toEqual(['208 209,210', '5', undefined])
    expect(links.map((link) => link?.dataset.mas)).toEqual([undefined, '', undefined])
    expect(goals[0]!.dataset.levels).toBe('15-25')
    expect(goals[0]!.dataset.stops).toBe('6000,3900')
  })

  it('«Ver en el mapa», solo si tiene paradas y con JavaScript', () => {
    const buttons = goals.map((goal) => goal.querySelector('.wm-goal__map'))
    expect(buttons.map(Boolean)).toEqual([true, false, false])
    expect(buttons[0]!.getAttribute('aria-label')).toContain('Un ciudadano modelo')
    expect(buttons[0]!.getAttribute('aria-pressed')).toBe('false')
    expect(buttons[0]!.hasAttribute('data-js-only')).toBe(true)
  })
})

describe('las guías sueltas de una zona', () => {
  const doc = render([
    zone('Astrub', [achievement('Uno')], { guides: guides(2) }),
    zone('Cueva', [achievement('Dos')], {
      guides: [{ name: 'Siega', href: '/siega', meta: 'Nivel 100 · Diaria', level: 100 }],
    }),
    zone('Cania', [], { guides: guides(3) }),
  ])
  const more = (anchor: string) => doc.querySelector(`#${anchor} details.wm-more`)!

  it('«Otras guías» es un <details> abierto, con el nivel de cada una y si se repite', () => {
    expect(more('astrub').hasAttribute('open')).toBe(true)
    // Sin recuentos en el texto.
    expect(more('astrub').querySelector('summary')!.textContent).toBe('Otras guías')
    expect(more('astrub').querySelectorAll('a')).toHaveLength(2)
    const [row] = more('cueva').querySelectorAll('li')
    expect(row!.dataset.levels).toBe('100-100')
    expect(row!.querySelector('small')!.textContent).toBe('Nivel 100 · Diaria')
  })

  it('una zona sin logros llama «Guías» a las suyas, y no pinta lista de logros', () => {
    expect(doc.querySelector('#cania .wm-goals')).toBeNull()
    expect(more('cania').querySelector('summary h3')!.textContent).toBe('Guías')
  })
})

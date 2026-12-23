// @vitest-environment happy-dom
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'

import { MetalogrosIndex } from '@/components/achievement/MetalogrosIndex'
import type { IndexAchievement, IndexView, IndexZone } from '@/lib/achievements/metalogros'

// El panel de una zona del índice de metalogros (DESIGN.md, Metalogros index components):
// los logros en una lista de filas, en dos columnas que se leen de arriba abajo, y sus guías
// sueltas en un <details>, plegado cuando son muchas. Sin JavaScript es la lista bajo las
// fichas; con la isla, el contenido del panel.

const achievement = (name: string, off = false): IndexAchievement => ({
  name,
  meta: '3 misiones · Niv. 15–25',
  off,
  ...(!off && { href: `/${name.toLowerCase().replaceAll(' ', '-')}` }),
})

const zone = (z: Partial<IndexZone> & Pick<IndexZone, 'name' | 'anchor'>): IndexZone => ({
  aliases: [],
  preparing: false,
  off: false,
  count: '',
  counts: '',
  quests: 0,
  achievements: [],
  guides: [],
  guidesFolded: false,
  ...z,
})

const guides = (count: number) =>
  Array.from({ length: count }, (_, index) => ({
    name: `Guía ${index + 1}`,
    href: `/guia-${index + 1}`,
  }))

function render(zones: IndexZone[]) {
  const view: IndexView = {
    stats: '',
    sections: [{ key: 'zones', title: 'Zonas', description: '', zones }],
    search: { z: [], a: [], q: [] },
  }
  const markup = renderToStaticMarkup(<MetalogrosIndex view={view} />)
  const doc = new DOMParser().parseFromString(markup, 'text/html')
  return (anchor: string) => doc.getElementById(anchor)!
}

describe('el panel de una zona', () => {
  const panel = render([
    zone({
      name: 'Astrub',
      anchor: 'astrub',
      achievements: [
        achievement('Un ciudadano modelo'),
        achievement('La ocasión hace al ladrón'),
        achievement('La gran biblioteca', true),
      ],
      guides: guides(2),
    }),
    zone({
      name: 'Alineamiento',
      anchor: 'alineamiento',
      achievements: [achievement('En guardia')],
      guides: guides(13),
      guidesFolded: true,
    }),
    zone({ name: 'Frigost', anchor: 'frigost', guides: guides(3) }),
  ])

  it('los logros son filas de una lista, sin tarjetas, en filas de la mitad redondeada arriba', () => {
    const list = panel('astrub').querySelector('ul.alist')!
    expect(list.getAttribute('style')).toBe('--rows:2')
    expect(panel('astrub').querySelector('.acards, .acard')).toBeNull()
    const rows = [...list.querySelectorAll(':scope > li > .arow')]
    expect(rows.map((row) => row.querySelector('.arow__n')?.textContent)).toEqual([
      'Un ciudadano modelo',
      'La ocasión hace al ladrón',
      'La gran biblioteca',
    ])
    expect(panel('alineamiento').querySelector('ul.alist')!.getAttribute('style')).toBe('--rows:1')
  })

  it('la fila entera es el enlace; la de En preparación no enlaza y lleva su etiqueta', () => {
    const [first, , off] = panel('astrub').querySelectorAll('.alist .arow')
    expect(first!.tagName).toBe('A')
    expect(first!.getAttribute('href')).toBe('/un-ciudadano-modelo')
    expect(first!.querySelector('.well.arow__icon')).not.toBeNull()
    expect(first!.querySelector('.arow__m')?.textContent).toBe('3 misiones · Niv. 15–25')
    expect(off!.tagName).toBe('DIV')
    expect(off!.classList.contains('arow--off')).toBe(true)
    expect(off!.getAttribute('aria-disabled')).toBe('true')
    expect(off!.querySelector('.arow__prep')?.textContent).toBe('En preparación')
  })

  // Son del logro, no de un miembro: la página es pública y sale igual para todos.
  it('cada fila lleva las misiones de su logro, y si pide algo más que ellas', () => {
    const rows = zone({
      name: 'Vulkania',
      anchor: 'vulkania',
      achievements: [
        { ...achievement('Trofeo de caza'), rows: '1975 5,6' },
        { ...achievement('Vivo o muerto'), rows: '208', more: true },
        achievement('Sin misiones'),
        achievement('La gran biblioteca', true),
      ],
    })
    const found = [...render([rows])('vulkania').querySelectorAll<HTMLElement>('.arow')]
    expect(found.map((row) => [row.dataset.logro, row.dataset.mas])).toEqual([
      ['1975 5,6', undefined],
      ['208', ''],
      [undefined, undefined],
      [undefined, undefined],
    ])
  })

  it('«Otras guías» es un <details> abierto con pocas guías y plegado con muchas', () => {
    const few = panel('astrub').querySelector('details.zmore')!
    expect(few.hasAttribute('open')).toBe(true)
    expect(few.querySelector('summary h3')?.textContent).toBe('Otras guías')
    expect(few.querySelectorAll('ul.zone__guides a')).toHaveLength(2)
    const many = panel('alineamiento').querySelector('details.zmore')!
    expect(many.hasAttribute('open')).toBe(false)
    expect(many.querySelectorAll('ul.zone__guides a')).toHaveLength(13)
    // Sin recuentos en el texto.
    expect(many.querySelector('summary')?.textContent).toBe('Otras guías')
  })

  it('una zona sin logros llama «Guías» a las suyas, y no pinta lista de logros', () => {
    expect(panel('frigost').querySelector('.alist')).toBeNull()
    expect(panel('frigost').querySelector('details.zmore summary h3')?.textContent).toBe('Guías')
  })
})

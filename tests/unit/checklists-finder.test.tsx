// @vitest-environment happy-dom
import { existsSync } from 'node:fs'
import path from 'node:path'

import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, describe, expect, it } from 'vitest'

import { finderDofus, firstPick } from '@/components/checklists/finder/find'
import { Finder } from '@/components/checklists/finder/Finder'
import { startFinder } from '@/components/checklists/finder/finder-ui'
import { castOf } from '@/components/checklists/windows/cast'
import type { ImageAsset } from '@/components/ui/types'
import type { ChecklistEntry } from '@/lib/checklists/list'
import type { ChecklistRoute, ChecklistRoutes } from '@/lib/checklists/routes'

// «¿Vas por un Dofus en concreto?» en /checklists: qué checklists dan cada Dofus y en qué paso.

const egg = (name: string): ImageAsset => ({ src: `/media/${name}.png`, width: 128, height: 128 })
const entry = (slug: string, more: Partial<ChecklistEntry> = {}): ChecklistEntry => ({
  name: slug,
  slug,
  state: 'published',
  href: `/${slug}`,
  ...more,
})
const route = (dofus: ChecklistRoute['dofus'], more: Partial<ChecklistRoute> = {}) => ({
  id: 1,
  kind: 'steps' as const,
  size: 300,
  dofus,
  ...more,
})
const dofus = (name: string, n?: number) => ({
  name,
  egg: egg(name),
  href: `/${name.toLowerCase()}`,
  ...(n && { n }),
})

const cast = castOf([
  entry('checklist-progresion'),
  entry('checklist-silvestre'),
  entry('lista-ocre'),
  entry('checklist-jyfus', { state: 'preparing', href: undefined }),
])
const routes: ChecklistRoutes = {
  'checklist-silvestre': route([dofus('Dofawa', 1), dofus('Ocre', 79)]),
  'checklist-progresion': route([
    dofus('Dofawa', 7),
    { name: 'Turquesa', egg: egg('Turquesa'), n: 228 },
    dofus('Ocre', 229),
    { name: 'Sin huevo', n: 300 },
  ]),
  'lista-ocre': route([dofus('Ocre')], { kind: 'souls' }),
  'checklist-jyfus': route([dofus('Dofawa', 3)]),
}

describe('finderDofus', () => {
  it('cada Dofus con huevo, en el orden del camino más largo, con las checklists que lo dan', () => {
    expect(finderDofus(cast, routes)).toEqual([
      {
        name: 'Dofawa',
        egg: egg('Dofawa'),
        href: '/dofawa',
        in: [
          { slug: 'checklist-progresion', n: 7 },
          { slug: 'checklist-silvestre', n: 1 },
        ],
      },
      {
        name: 'Turquesa',
        egg: egg('Turquesa'),
        in: [{ slug: 'checklist-progresion', n: 228 }],
      },
      {
        name: 'Ocre',
        egg: egg('Ocre'),
        href: '/ocre',
        in: [
          { slug: 'checklist-progresion', n: 229 },
          { slug: 'checklist-silvestre', n: 79 },
          { slug: 'lista-ocre' },
        ],
      },
    ])
  })

  it('sale elegido el que dan más checklists', () => {
    expect(firstPick(finderDofus(cast, routes))?.name).toBe('Ocre')
    expect(firstPick([])).toBeUndefined()
  })
})

let stop: (() => void) | undefined
afterEach(() => stop?.())
const open = () => {
  document.body.innerHTML = renderToStaticMarkup(<Finder cast={cast} routes={routes} />)
  const root = document.querySelector<HTMLElement>('[data-finder]')!
  stop = startFinder(root)
  return root
}
/** Los que se ven: su paso y a dónde llevan. */
const shown = (root: HTMLElement) =>
  [...root.querySelectorAll<HTMLElement>('.is-in')].map((one) => {
    expect(one.inert).toBe(false)
    return [
      one.style.getPropertyValue('--k'),
      one.querySelector('b')!.textContent,
      one.querySelector('a')!.getAttribute('href'),
    ]
  })
const press = (root: HTMLElement, name: string) =>
  root.querySelector<HTMLButtonElement>(`button[data-name="${name}"]`)!.click()
const pressed = (root: HTMLElement) =>
  [...root.querySelectorAll('[aria-pressed="true"]')].map((one) => one.getAttribute('title'))

describe('Finder', () => {
  it('el servidor deja elegido uno, con sus checklists, su paso y su guía', () => {
    const root = open()
    expect(pressed(root)).toEqual(['Ocre'])
    expect(root.querySelector('[role="status"]')!.textContent).toBe('Ocre')
    expect(shown(root)).toEqual([
      ['0', 'Paso 229', '/checklist-progresion#paso-229'],
      ['1', 'Paso 79', '/checklist-silvestre#paso-79'],
      ['2', 'Sus almas', '/lista-ocre'],
    ])
    const guide = root.querySelector<HTMLAnchorElement>('[data-guide-link]')!
    expect([guide.getAttribute('href'), guide.hidden]).toEqual(['/ocre', false])
  })

  it('al elegir otro cambian las checklists, los pasos y la guía; los que no lo dan no se alcanzan', () => {
    const root = open()
    press(root, 'Dofawa')
    expect(pressed(root)).toEqual(['Dofawa'])
    expect(root.querySelector('[role="status"]')!.textContent).toBe('Dofawa')
    expect(root.querySelector<HTMLElement>('[data-cast]')!.style.getPropertyValue('--n')).toBe('2')
    expect(shown(root)).toEqual([
      ['0', 'Paso 7', '/checklist-progresion#paso-7'],
      ['1', 'Paso 1', '/checklist-silvestre#paso-1'],
    ])
    expect(root.querySelector<HTMLElement>('[data-slug="lista-ocre"]')!.inert).toBe(true)

    const guide = root.querySelector<HTMLAnchorElement>('[data-guide-link]')!
    press(root, 'Turquesa')
    expect(guide.hidden).toBe(true)
    press(root, 'Ocre')
    expect([guide.getAttribute('href'), guide.hidden]).toEqual(['/ocre', false])
    expect(shown(root).at(-1)).toEqual(['2', 'Sus almas', '/lista-ocre'])
  })

  it('sin nada que comparar no sale', () => {
    const markup = (some: ChecklistRoutes) =>
      renderToStaticMarkup(<Finder cast={cast} routes={some} />)
    expect(markup({})).toBe('')
    // Un solo Dofus, o ninguno en dos checklists.
    expect(markup({ 'lista-ocre': route([dofus('Ocre')]) })).toBe('')
    expect(markup({ 'checklist-silvestre': route([dofus('Dofawa', 1), dofus('Ocre', 79)]) })).toBe(
      '',
    )
  })

  it('el fondo existe en sus dos anchos', () => {
    const files = open().querySelector('.fd__bg img')!.getAttribute('srcset')!.split(', ')
    expect(files).toHaveLength(2)
    for (const file of files) {
      expect(existsSync(path.resolve('public', file.split(' ')[0]!.slice(1))), file).toBe(true)
    }
  })
})

// @vitest-environment happy-dom
import { existsSync } from 'node:fs'
import path from 'node:path'

import { renderToStaticMarkup } from 'react-dom/server'
import sharp from 'sharp'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { FRAME, mapSpots } from '@/components/checklists/team/map-spot'
import { Team } from '@/components/checklists/team/Team'
import {
  shownTeam,
  startRealTeam,
  teamChecklist,
  type TeamEnv,
} from '@/components/checklists/team/team-real'
import { startTeam } from '@/components/checklists/team/team-ui'
import { castOf } from '@/components/checklists/windows/cast'
import { Windows } from '@/components/checklists/windows/Windows'
import type { ChecklistEntry } from '@/lib/checklists/list'
import type { PosterProgressModel } from '@/lib/checklists/poster-progress'
import { CHARACTER_KEY, type Character } from '@/lib/checklists/progress/character'
import { emptyProgress, PROGRESS_KEY } from '@/lib/checklists/progress/store'
import type { ChecklistRoute, ChecklistRoutes } from '@/lib/checklists/routes'
import { stepPlace } from '@/lib/checklists/step-place'
import type { TeamMember } from '@/lib/checklists/team'
import { parseTeamIds, teamRows } from '@/lib/members/team-checklists'

// El mapa del equipo de /checklists: el ejemplo del servidor, el equipo de verdad con Premium y lo
// que da su ruta de cada personaje.

const entry = (slug: string): ChecklistEntry => ({
  name: slug,
  slug,
  state: 'published',
  href: `/${slug}`,
})
const steps = (count: number, zone: string) =>
  Array.from({ length: count }, (_, i) => ({ name: `Paso de ${zone} ${i + 1}`, zone }))
const road = (id: number, zone: string): ChecklistRoute => ({
  id,
  kind: 'steps',
  size: 100,
  dofus: [],
  steps: steps(100, zone),
})
const cast = castOf([
  entry('checklist-progresion'),
  entry('checklist-silvestre'),
  entry('lista-ocre'),
])
const routes: ChecklistRoutes = {
  'checklist-progresion': road(1, 'Amakna'),
  'checklist-silvestre': road(2, 'Frigost II'),
  'lista-ocre': { id: 3, kind: 'souls', size: 337, dofus: [] },
}

const character = (i: number, more: Partial<Character> = {}): Character => ({
  id: `p${i}`,
  name: `Kiwi ${i}`,
  server: 'Dakal',
  head: '/img/game/cabezas/ocra-mujer.webp',
  readOnly: false,
  ...more,
})
const many = (count: number, more?: Partial<Character>) =>
  Array.from({ length: count }, (_, i) => character(i, more))
const doing = (id: string, slug: string, n: number): TeamMember => ({
  id,
  checklists: [{ slug, pct: n, n, name: `Paso ${n}`, at: [2100, 2600] }],
})

describe('stepPlace', () => {
  it('por la zona, y si no la dice, por el nombre; sin región, Astrub', () => {
    const frigost = stepPlace({ zone: 'Niv. 115 · Frigost II' })
    expect(stepPlace({ name: 'Llegar a FRIGOST' })).toEqual(frigost)
    expect(stepPlace({ zone: 'Pandala', name: 'Volver a Frigost' })).not.toEqual(frigost)
    expect(stepPlace({ zone: 'Todas partes' })).toEqual(stepPlace({}))
  })
})

describe('mapSpots', () => {
  it('uno solo, en su punto', () => {
    const [[left, top]] = mapSpots([[4900, 3450]]) as [[number, number]]
    expect(left).toBeCloseTo(((4900 - FRAME.x) / FRAME.width) * 100, 0)
    expect(top).toBeCloseTo(50, 0)
  })

  it('ocho en el mismo sitio, aunque sea una esquina, dentro y sin repetir sitio', () => {
    for (const corner of [
      [2100, 2600],
      [9400, 200],
      [300, 6800],
    ] as const) {
      const spots = mapSpots(Array.from({ length: 8 }, () => corner))
      expect(new Set(spots.map(String)).size).toBe(8)
      for (const [left, top] of spots) {
        expect(left).toBeGreaterThan(5)
        expect(left).toBeLessThan(95)
        expect(top).toBeGreaterThan(20)
        expect(top).toBeLessThan(100)
      }
    }
  })
})

describe('parseTeamIds', () => {
  const id = (n: number) => `00000000-0000-4000-8000-00000000000${n}`
  it('de uno a ocho ids, sin repetir; si no, nada', () => {
    expect(parseTeamIds(`${id(2)},${id(1)},${id(2)}`)).toEqual([id(2), id(1)])
    expect(parseTeamIds([1, 2, 3, 4, 5, 6, 7, 8].map(id).join())).toHaveLength(8)
    expect(parseTeamIds([0, 1, 2, 3, 4, 5, 6, 7, 8].map(id).join())).toBeNull()
    for (const bad of [null, '', 'a', `${id(1)},`]) expect(parseTeamIds(bad)).toBeNull()
  })
})

describe('teamRows', () => {
  const model = (slug: string, id: number, quest: number): PosterProgressModel => ({
    kind: 'steps',
    slug,
    id,
    steps: [
      [`${slug}-a`, [[quest, 'mandatory']]],
      [`${slug}-b`, [[quest + 1, 'mandatory']]],
    ],
    weights: [
      [100, [100]],
      [100, [100]],
    ],
    objectives: {},
    prereqs: {},
    anyOf: [],
    completedBy: [],
  })
  const models = [
    model('checklist-silvestre', 2, 10),
    model('checklist-progresion', 1, 30),
    { kind: 'souls' as const, slug: 'lista-ocre', souls: [1, 2] },
  ]

  it('las empezadas, con el primer paso sin marcar, su nombre y su sitio', () => {
    const steps = { 'checklist-silvestre-a': { done: true, at: 5 } }
    expect(teamRows({ ...emptyProgress(), steps, souls: { 1: 1 } }, models, routes)).toEqual([
      {
        slug: 'checklist-silvestre',
        pct: 50,
        n: 2,
        name: 'Paso de Frigost II 2',
        at: stepPlace({ zone: 'Frigost' }),
      },
      { slug: 'lista-ocre', pct: 50 },
    ])
  })

  it('una terminada va sin paso, y sin nada marcado no hay ninguna', () => {
    const done = { done: true, at: 5 }
    const steps = { 'checklist-progresion-a': done, 'checklist-progresion-b': done }
    const progress = { ...emptyProgress(), steps }
    expect(teamRows(progress, models, routes)).toEqual([{ slug: 'checklist-progresion', pct: 100 }])
    expect(teamRows(emptyProgress(), models, routes)).toEqual([])
  })
})

describe('shownTeam', () => {
  it('el activo, los de su servidor multicuenta, los últimos usados y los demás, hasta ocho', () => {
    const list = [
      character(0, { server: 'Tal Kasha' }),
      character(1),
      character(2),
      character(3, { server: 'Tal Kasha' }),
    ]
    const ids = (active: string, recent: string[]) =>
      shownTeam({ v: 1, active, list }, recent).map(({ id }) => id)
    expect(ids('p3', ['p2', '*Tal Kasha'])).toEqual(['p3', 'p0', 'p2', 'p1'])
    expect(ids('p1', ['p2', 'p0'])).toEqual(['p1', 'p2', 'p0', 'p3'])
    expect(shownTeam({ v: 1, active: 'p98', list: many(99) }, [])).toHaveLength(8)
  })
})

describe('teamChecklist', () => {
  it('la última marcada si alguien va por un paso suyo; si no, la de más personajes', () => {
    const team = [doing('a', 'x', 3), doing('b', 'y', 3), doing('c', 'y', 9)]
    expect(teamChecklist(team, 'x')).toBe('x')
    expect(teamChecklist(team, 'z')).toBe('y')
    expect(teamChecklist(team)).toBe('y')
    expect(teamChecklist([{ id: 'a', checklists: [{ slug: 'x', pct: 100 }] }], 'x')).toBeUndefined()
  })
})

const page = () => {
  document.body.innerHTML = renderToStaticMarkup(
    <main>
      <Windows cast={cast} routes={routes} />
      <Team cast={cast} routes={routes} />
    </main>,
  )
  return {
    root: document.querySelector<HTMLElement>('[data-team]')!,
    windows: document.querySelector<HTMLElement>('[data-windows]')!,
  }
}
const texts = (selector: string) =>
  [...document.querySelectorAll(selector)].map((node) => node.textContent!.trim())

describe('Team', () => {
  it('sin una checklist con pasos no hay mapa', () => {
    const markup = renderToStaticMarkup(
      <Team cast={cast} routes={{ 'lista-ocre': routes['lista-ocre'] }} />,
    )
    expect(markup).toBe('')
  })

  it('el ejemplo, con pasos de verdad de la checklist, y todas sus imágenes', () => {
    page()
    expect(texts('[data-list="equipo"] li small')[0]).toBe('Paso 40: Paso de Frigost II 40')
    expect(document.querySelectorAll('[data-map="equipo"] .tmap__q')).toHaveLength(4)
    expect(document.querySelectorAll('[data-list="grupo"] li')).toHaveLength(4)
    expect(texts('.tmap__v b')).toEqual(['Dofus Silvestre', 'Paso 40', 'Paso 41', 'Paso 42'])
    for (const { src } of document.querySelectorAll<HTMLImageElement>('.tmap img')) {
      const file = path.join('public', new URL(src, 'http://x').pathname)
      expect(existsSync(file), file).toBe(true)
    }
  })

  it('cada figura dice su ancho y su alto, los de su archivo', async () => {
    const html = renderToStaticMarkup(<Team cast={cast} routes={routes} />)
    const figures = [...html.matchAll(/<img [^>]*\/cuerpos\/[^>]*>/g)].map(([img]) => img)
    expect(figures.length).toBeGreaterThan(0)
    for (const img of figures) {
      const of = (name: string) => img.match(new RegExp(`${name}="([^"]+)"`))?.[1]
      const file = await sharp(path.join('public', of('src')!)).metadata()
      expect([of('src'), of('width'), of('height')]).toEqual([
        of('src'),
        String(file.width),
        String(file.height),
      ])
    }
  })

  it('con menos pasos que los de la ventanita no se rompe', () => {
    const short = { ...road(2, 'Frigost'), size: 2, steps: steps(2, 'Frigost') }
    document.body.innerHTML = renderToStaticMarkup(
      <Team cast={cast} routes={{ 'checklist-silvestre': short }} />,
    )
    expect(document.querySelectorAll('.tmap__s')).toHaveLength(2)
  })
})

/** Lo guardado en el navegador, como lo dejaría una cuenta con esos personajes. */
function storageWith(list: Character[], active = list[0]?.id, marked?: number) {
  const data = new Map<string, string>()
  if (active) data.set(CHARACTER_KEY, JSON.stringify({ v: 1, active, list }))
  if (marked) {
    const quests = { 10: { o: 'done', at: 5, by: { c: marked } } }
    data.set(PROGRESS_KEY, JSON.stringify({ ...emptyProgress(), quests }))
  }
  return {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => void data.set(key, value),
    removeItem: (key: string) => void data.delete(key),
  }
}

describe('startRealTeam', () => {
  let stop: (() => void) | undefined
  beforeEach(() => document.documentElement.setAttribute('data-premium', ''))
  afterEach(() => {
    stop?.()
    document.documentElement.removeAttribute('data-premium')
  })
  const start = async (storage: TeamEnv['storage'], team: TeamMember[]) => {
    const { root, windows } = page()
    const load = vi.fn(async () => team)
    stop = startRealTeam(root, windows, { storage, load })
    await new Promise((done) => setTimeout(done))
    return { root, windows, load }
  }

  it('con un personaje no pregunta nada y queda el ejemplo', async () => {
    const { root, load } = await start(storageWith(many(1)), [])
    expect(load).not.toHaveBeenCalled()
    expect(root.dataset.real).toBeUndefined()
    expect(texts('[data-list="equipo"] b')[0]).toBe('Lin')
  })

  it('pone a los tuyos: el que va por un paso, en el mapa; los demás, en la lista', async () => {
    const list = [character(0), character(1, { head: null }), character(2), character(3)]
    const { root } = await start(storageWith(list, 'p0', 2), [
      doing('p0', 'checklist-silvestre', 40),
      doing('p1', 'checklist-silvestre', 9),
      { id: 'p2', checklists: [{ slug: 'checklist-silvestre', pct: 100 }] },
      { id: 'p3', checklists: [] },
    ])
    expect(root.dataset.real).toBe('')
    expect(texts('[data-map="equipo"] .tmap__q span:last-child')).toEqual([
      'Kiwi 0 paso 40',
      'Kiwi 1 paso 9',
    ])
    expect(texts('[data-map="equipo"] .ck-letter')).toEqual(['K'])
    expect(texts('[data-list="equipo"] small')).toEqual([
      'Paso 40: Paso 40',
      'Paso 9: Paso 9',
      'La terminó',
      'Sin empezar',
    ])
    expect(texts('[data-list="equipo"] em')).toEqual(['Tú'])
    expect(texts('[data-team-lead]')).toEqual(['Dofus Silvestre, la última que marcaste.'])
    const heads = document.querySelector<HTMLElement>('[data-team-of="checklist-silvestre"]')!
    expect(heads.hidden).toBe(false)
    expect(heads.querySelectorAll('.sr-only')).toHaveLength(3)
    expect(
      document.querySelector<HTMLElement>('[data-team-of="checklist-progresion"]')!.hidden,
    ).toBe(true)
  })

  it('con 99 enseña ocho y cuántos quedan, y en la ventana cuatro caras', async () => {
    const list = many(99)
    const { root, load } = await start(
      storageWith(list),
      list.slice(0, 8).map(({ id }, i) => doing(id, 'checklist-progresion', i + 2)),
    )
    expect(load).toHaveBeenCalledWith(list.slice(0, 8).map(({ id }) => id))
    expect(document.querySelectorAll('[data-list="equipo"] li')).toHaveLength(8)
    expect(root.querySelector('[data-map="equipo"]')!.hasAttribute('data-many')).toBe(true)
    expect(texts('[data-rest]')).toEqual(['Y 91 personajes más, en tu cuenta'])
    expect(root.querySelector('[data-team-go]')!.getAttribute('href')).toBe('/checklist-progresion')
    expect(texts('[data-team-lead]')).toEqual(['Progresión, donde van más personajes.'])
    const heads = document.querySelector('[data-team-of="checklist-progresion"]')!
    expect(heads.querySelectorAll('img')).toHaveLength(4)
    expect(heads.querySelector('i')!.textContent).toBe('+4')
  })

  it('sin Premium vuelve el ejemplo', async () => {
    const { root } = await start(storageWith(many(2)), [doing('p0', 'checklist-progresion', 5)])
    expect(root.dataset.real).toBe('')
    document.documentElement.removeAttribute('data-premium')
    await new Promise((done) => setTimeout(done))
    expect(root.dataset.real).toBeUndefined()
    expect(texts('[data-list="equipo"] b')[0]).toBe('Lin')
    expect(document.querySelectorAll('[data-team-of]:not([hidden])')).toHaveLength(0)
  })
})

describe('startTeam', () => {
  it('cambia de vista: una abierta cada vez', () => {
    const { root, windows } = page()
    const stop = startTeam(root, windows, null)
    const tabs = [...root.querySelectorAll('button')]
    tabs[2]!.click()
    expect(root.dataset.view).toBe('encima')
    expect(tabs.map((tab) => tab.getAttribute('aria-expanded'))).toEqual(['false', 'false', 'true'])
    stop()
  })
})

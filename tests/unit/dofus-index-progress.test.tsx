// @vitest-environment happy-dom
import { act } from 'react'
import { hydrateRoot, type Root } from 'react-dom/client'
import { renderToString } from 'react-dom/server'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { DofusIndex } from '@/components/dofus/DofusIndex'
import { PROGRESS_KEY } from '@/lib/browser-storage/keys'
import { writeCharacters, type Character } from '@/lib/checklists/progress/character'
import { noteRecent } from '@/lib/checklists/progress/character-list'
import { emptyProgress } from '@/lib/checklists/progress/store'
import type { DofusIndexView, IndexDofus } from '@/lib/dofus-guides/index-view'

// Lo que llevas de cada Dofus en su índice (index-progress.ts), sobre la página de verdad con React
// puesto: al elegir otro Dofus cambia la escena y la isla tiene que volver a poner lo suyo.

const one = (id: string, name: string): Character => ({
  id,
  name,
  server: 'Tal Kasha',
  head: `/img/game/cabezas/${id}.webp`,
  readOnly: false,
})
const dofus = (slug: string, name: string, questRows?: string): IndexDofus => ({
  name,
  slug,
  href: `/${slug}`,
  work: '2 misiones',
  egg: `/${slug}.webp`,
  search: slug,
  steps: { title: 'X', steps: [{ name: 'a', href: `/${slug}#m1` }], more: 0 },
  ...(questRows && { questRows }),
})
const view: DofusIndexView = {
  // El segundo tiene una fila con dos misiones que valen lo mismo; el tercero, nada que marcar.
  dofus: [dofus('uno', 'Uno', '1 2'), dofus('dos', 'Dos', '5 6,7'), dofus('tres', 'Tres')],
  soon: [],
  filters: [],
  featured: 0,
  shared: [],
}

let root: Root
let stop: (() => void) | undefined
let team: Record<string, number[]>

const seed = (...ids: number[]) =>
  localStorage.setItem(
    PROGRESS_KEY,
    JSON.stringify({
      ...emptyProgress(),
      quests: Object.fromEntries(ids.map((id) => [id, { o: 'done', at: 1 }])),
    }),
  )
async function start(list = [one('lin', 'Lin')]) {
  writeCharacters(localStorage, { v: 1, active: 'lin', list })
  vi.resetModules()
  const island = await import('@/components/dofus/index-progress')
  stop = island.startIndexProgress()
}
const scene = () => document.querySelector<HTMLElement>('.dscene')!
const says = () => scene().querySelector('.dscene__pc')!.textContent
const filled = () => scene().style.getPropertyValue('--pc')
const bars = () => [...document.querySelectorAll('.dgal__done-p')].map((el) => el.textContent)
const greys = () => scene().querySelectorAll('.egg-grey').length
const choose = (name: string) =>
  act(async () => {
    document.querySelector<HTMLElement>(`.dscene__eggs [aria-label="${name}"]`)!.click()
  })

beforeEach(async () => {
  localStorage.clear()
  window.dispatchEvent(new StorageEvent('storage', { key: null }))
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  // happy-dom no tiene las fuentes del documento.
  Object.defineProperty(document, 'fonts', {
    value: { ready: Promise.resolve() },
    configurable: true,
  })
  team = {}
  vi.stubGlobal(
    'fetch',
    vi.fn(async () =>
      Response.json({ profiles: Object.entries(team).map(([id, done]) => ({ id, done })) }),
    ),
  )
  const page = <DofusIndex view={view} intro={null} />
  document.body.innerHTML = `<div>${renderToString(page)}</div>`
  await act(async () => {
    root = hydrateRoot(document.body.firstElementChild!, page)
  })
})
afterEach(async () => {
  stop?.()
  stop = undefined
  await act(async () => root.unmount())
  vi.unstubAllGlobals()
  document.body.innerHTML = ''
})

describe('con un personaje', () => {
  it('las tarjetas y la escena dicen cuánto llevas, y el huevo se llena hasta ahí', async () => {
    seed(1, 7)
    await start()
    expect(bars()).toEqual(['50 %', '50 %'])
    const bar = document.querySelector<HTMLElement>('.dgal__done')!
    expect(bar.getAttribute('aria-label')).toBe('50 % de sus misiones hechas')
    expect(bar.style.getPropertyValue('--ratio')).toBe('0.5')
    expect([says(), filled(), greys()]).toEqual(['Lin: 50 %', '50', 1])
  })

  it('al elegir otro, la escena dice lo suyo', async () => {
    seed(5, 6)
    await start()
    expect(says()).toBe('Lin: 0 %')
    await choose('Dos')
    await vi.waitFor(() => expect(says()).toBe('Lin ya lo tiene'))
    expect([filled(), greys(), scene().dataset.dofus]).toEqual(['100', 1, 'dos'])
    expect(bars()).toEqual(['0 %', 'Completo'])
  })

  it('un Dofus sin misiones que marcar se queda entero y no dice nada', async () => {
    await start()
    await choose('Tres')
    await vi.waitFor(() => expect(scene().dataset.dofus).toBe('tres'))
    expect([says(), filled(), greys()]).toEqual(['', '100', 0])
  })
})

it('con todo el equipo, lo que llevan entre todos', async () => {
  noteRecent(localStorage, '*Tal Kasha', 'lin')
  seed(1)
  team = { lin: [1], sol: [1, 2] }
  await start([one('lin', 'Lin'), one('sol', 'Sol')])
  await vi.waitFor(() => expect(says()).toBe('Todo el equipo: 75 %'))
  expect(bars()).toEqual(['75 %', '0 %'])
})

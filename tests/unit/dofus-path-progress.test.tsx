// @vitest-environment happy-dom
import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { DofusArrival, DofusBackdrop } from '@/components/dofus/DofusArrival'
import { DofusBar } from '@/components/dofus/DofusEnd'
import { DofusPath } from '@/components/dofus/DofusPath'
import { WALKED_EVENT } from '@/components/dofus/trail'
import {
  PICK_CHARACTER_EVENT,
  readCharacters,
  writeCharacters,
  type Character,
  type PickCharacter,
} from '@/lib/checklists/progress/character'
import { noteRecent } from '@/lib/checklists/progress/character-list'
import type { DofusGuideView } from '@/lib/dofus-guides/page'

// Lo que lleva cada personaje en la guía de un Dofus (path-progress.ts), sobre el marcado real. El menú
// de la cuenta, que es quien cambia de personaje, es un doble.

const one = (id: string, server = 'Tal Kasha') =>
  ({
    id,
    name: id[0]!.toUpperCase() + id.slice(1),
    server,
    head: `/img/game/cabezas/${id}.webp`,
    readOnly: false,
  }) satisfies Character

const TEAM = ['lin', 'kairo', 'sol'].map((id) => one(id))

const quest = (id: number, title: string, href: string | null = `/${id}`) => ({
  id: `m${id}`,
  kind: 'quest',
  title,
  ...(href && { href }),
  questIds: [id],
})
const stop = (id: string, name: string, quests: object[]) => ({
  id,
  name,
  quests,
  lead: [],
  notes: [],
})

/** Dos paradas: tres misiones y un enlace suelto, que no se marca. */
const view = {
  title: 'Dofus Plateado',
  breadcrumb: { parents: [{ name: 'Guías de Dofus', href: '/guias-dofus' }], jsonLd: {} },
  egg: { src: '/huevo.webp', width: 10, height: 10 },
  first: '/1',
  prerequisites: [],
  stops: [
    stop('p1', 'Incarnam', [quest(1, 'Uno'), quest(2, 'Dos')]),
    stop('p2', 'Astrub', [
      { id: 'm9', kind: 'link', title: 'Suelto', href: '/suelto' },
      quest(3, 'Tres', null),
    ]),
  ],
  bar: [
    { id: 'p1', label: 'Incarnam' },
    { id: 'p2', label: 'Astrub' },
  ],
  body: { intro: [], steps: [], outro: [] },
} as unknown as DofusGuideView

const page = (shown: DofusGuideView) =>
  renderToStaticMarkup(
    <main className="dguide">
      <DofusBackdrop egg={shown.egg} />
      <DofusArrival view={shown} />
      <DofusPath view={shown} scenes={[]} />
      <DofusBar view={shown} />
    </main>,
  )

let done: Record<string, number[]>
let posts: { profile: string; entries: { key: string; removed?: boolean }[] }[]
let online: boolean

const onPick = (event: Event) => {
  event.preventDefault()
  const { id, done: settled } = (event as CustomEvent<PickCharacter>).detail
  queueMicrotask(() => {
    const characters = readCharacters(localStorage)!
    noteRecent(localStorage, id, characters.active)
    writeCharacters(localStorage, { ...characters, active: id })
    settled?.()
  })
}

let stopIsland: (() => void) | undefined
async function start(active: string, list: Character[]) {
  writeCharacters(localStorage, { v: 1, active, list })
  vi.resetModules()
  const island = await import('@/components/dofus/path-progress')
  stopIsland = island.startPathProgress()
  await vi.waitFor(() => expect(who().textContent).not.toBe(''))
}

const root = () => document.querySelector<HTMLElement>('.dguide')!
const who = () => document.querySelector<HTMLButtonElement>('.dwho__b')!
const says = () => [...who().querySelectorAll('b, small')].map((node) => node.textContent)
const row = (id: number) => document.getElementById(`m${id}`)!
const check = (id: number) => row(id).querySelector<HTMLButtonElement>('.dquest__ck')!
const doneRows = () => [...document.querySelectorAll('.dquest[data-done]')].map((el) => el.id)
const here = (id: number) => row(id).querySelector('.dquest__who .sr-only')?.textContent
const counts = () => [...document.querySelectorAll('.dstop__pc')].map((el) => el.textContent)
const go = () => document.querySelector<HTMLAnchorElement>('.darr__go')!
const filled = () => root().style.getPropertyValue('--pc')
const dialog = () => document.querySelector<HTMLDialogElement>('dialog.play[open]')
const tile = (key: string) => dialog()!.querySelector<HTMLElement>(`[data-pick="${key}"]`)!
const toast = () => document.querySelector('.toast[data-visible]')?.textContent

beforeEach(() => {
  localStorage.clear()
  window.dispatchEvent(new StorageEvent('storage', { key: null }))
  done = {}
  posts = []
  online = true
  window.addEventListener(PICK_CHARACTER_EVENT, onPick)
  vi.stubGlobal(
    'fetch',
    vi.fn((_: string, init?: RequestInit) => {
      if (init?.method === 'POST') {
        posts.push(JSON.parse(init.body as string))
        return Promise.resolve(Response.json({ now: 1 }))
      }
      if (!online) return Promise.reject(new Error('sin red'))
      const { list } = readCharacters(localStorage)!
      return Promise.resolve(
        Response.json({ profiles: list.map(({ id }) => ({ id, done: done[id] ?? [] })) }),
      )
    }),
  )
  document.body.innerHTML = page(view)
})

afterEach(() => {
  stopIsland?.()
  stopIsland = undefined
  window.removeEventListener(PICK_CHARACTER_EVENT, onPick)
  vi.unstubAllGlobals()
  document.body.innerHTML = ''
})

describe('con un solo personaje', () => {
  it('sin nada hecho, dice sus misiones y no se puede cambiar de personaje', async () => {
    await start('lin', [one('lin')])
    expect(says()).toEqual(['Lin', '0 de 3 misiones'])
    expect(who().disabled).toBe(true)
    expect(who().getAttribute('aria-label')).toBe('Juegas con Lin, 0 de 3 misiones')
    expect(counts()).toEqual(['0 de 2 hechas', '0 de 1 hecha'])
    expect([go().textContent, go().getAttribute('href')]).toEqual(['Empezar', '/1'])
    expect(filled()).toBe('0')
  })

  it('al marcar cambia la fila, la parada, la barra, el huevo y por dónde seguir', async () => {
    await start('lin', [one('lin')])
    const redrawn = vi.fn()
    root().addEventListener(WALKED_EVENT, redrawn)
    check(1).click()
    await vi.waitFor(() => expect(doneRows()).toEqual(['m1']))
    expect(check(1).getAttribute('aria-pressed')).toBe('true')
    expect(check(1).hasAttribute('data-fresh')).toBe(true)
    expect(says()).toEqual(['Lin', '1 de 3 misiones'])
    expect(counts()[0]).toBe('1 de 2 hechas')
    expect([go().textContent, go().getAttribute('href')]).toEqual(['Seguir: Dos', '/2'])
    expect(filled()).toBe('33')
    expect(here(2)).toBe('Aquí va Lin')
    expect(redrawn).toHaveBeenCalled()
    await vi.waitFor(() => expect(toast()).toContain('«Uno» hecha para Lin'))

    check(2).click()
    await vi.waitFor(() => expect(counts()[0]).toBe('Terminado'))
    expect(document.querySelector('.dbar a[href="#p1"]')!.hasAttribute('data-done')).toBe(true)
    expect(document.querySelector('.dbar a[href="#p2"] .dbar__me')).not.toBeNull()
    // La que sigue no tiene guía: lleva a su fila.
    expect(go().getAttribute('href')).toBe('#m3')

    check(3).click()
    await vi.waitFor(() => expect(says()).toEqual(['Lin', 'Terminado']))
    expect([go().textContent, go().getAttribute('href')]).toEqual([
      'Repasar desde el principio',
      '/1',
    ])
    expect(document.querySelector('.dbar__egg .dbar__me')).not.toBeNull()

    check(1).click()
    await vi.waitFor(() => expect(doneRows()).toEqual(['m2', 'm3']))
    expect(posts).toEqual([])
  })

  it('un enlace suelto no lleva marca', async () => {
    await start('lin', [one('lin')])
    expect(row(9).querySelector('.dquest__ck')).toBeNull()
  })
})

describe('con más personajes', () => {
  it('cada uno sale en la primera misión que le falta', async () => {
    done = { kairo: [1], sol: [1, 2, 3] }
    await start('lin', [...TEAM, one('hugo', 'Draconiros')])
    await vi.waitFor(() => expect(here(2)).toBe('Aquí va Kairo'))
    // Hugo juega en otro servidor.
    expect(here(1)).toBe('Aquí va Lin')
    expect(row(1).querySelector('[data-you]')).not.toBeNull()
    expect(who().disabled).toBe(false)
  })

  it('el selector dice cómo va cada uno, y al elegir se cierra y la guía pasa a ser suya', async () => {
    done = { kairo: [1], sol: [1, 2, 3] }
    await start('lin', TEAM)
    await vi.waitFor(() => expect(here(2)).toBe('Aquí va Kairo'))
    who().click()
    expect(tile('kairo').textContent).toContain('1 de 3')
    expect(tile('sol').textContent).toContain('listo')
    expect(tile('*Tal Kasha').textContent).toContain('44 %')
    expect(dialog()!.querySelector('.play__foot')).toBeNull()
    expect(dialog()!.querySelector('.play__count')!.textContent).toBe('1 de 3 lo terminó')

    tile('kairo').click()
    await vi.waitFor(() => expect(dialog()).toBeNull())
    expect(who().getAttribute('aria-expanded')).toBe('false')
    expect(says()[0]).toBe('Kairo')
  })

  it('con todo el equipo, una misión está hecha cuando la hicieron todos', async () => {
    done = { kairo: [1], sol: [1, 2] }
    noteRecent(localStorage, '*Tal Kasha', 'lin')
    await start('lin', TEAM)
    await vi.waitFor(() => expect(says()).toEqual(['Todo el equipo', '33 % entre los 3']))
    expect(doneRows()).toEqual([])
    expect(check(1).getAttribute('aria-label')).toBe(
      'Marcar «Uno» como hecha para todo el equipo. La hicieron 2 de 3',
    )
    // Solo cambia a quien le falta.
    check(2).click()
    await vi.waitFor(() => expect(doneRows()).toEqual(['m2']))
    expect(posts.map((post) => post.profile)).toEqual(['kairo'])
    await vi.waitFor(() => expect(toast()).toContain('«Dos» hecha para Lin y Kairo'))
  })

  it('sin saber qué hicieron los demás, sigue con el activo y no se inventa cómo van', async () => {
    online = false
    noteRecent(localStorage, '*Tal Kasha', 'lin')
    await start('lin', TEAM)
    await vi.waitFor(() => expect(says()).toEqual(['Lin', '0 de 3 misiones']))
    who().click()
    expect(tile('kairo').querySelector('.play__p')!.textContent).toBe('')
  })
})

describe('la página', () => {
  it('llega con la navegación del cliente y se vuelve a poner', async () => {
    await start('lin', [one('lin')])
    check(1).click()
    await vi.waitFor(() => expect(doneRows()).toEqual(['m1']))
    document.body.innerHTML = page(view)
    await vi.waitFor(() => expect(doneRows()).toEqual(['m1']))
    expect(document.querySelectorAll('.dwho__b')).toHaveLength(1)
  })

  it('sin misiones que marcar no hay hueco para nada', () => {
    document.body.innerHTML = page({ ...view, stops: [] })
    expect(document.querySelector('.dwho, .dstop__pc')).toBeNull()
  })
})

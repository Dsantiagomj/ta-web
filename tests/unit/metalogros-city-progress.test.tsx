// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import type { IndexCity } from '@/lib/achievements/metalogros'
import { METALOGROS_CITY_KEY } from '@/lib/browser-storage/metalogros-keys'
import { CHARACTER_KEY } from '@/lib/checklists/progress/character'
import { PROGRESS_KEY, readProgress } from '@/lib/checklists/progress/store'

import { achievement, indexMarkup, zone } from './metalogros-fixture'

// Lo que lleva cada uno en Alineamiento (Premium, metalogros-city-progress.ts), sobre el marcado real.

const quests = (...list: [number | undefined, string, string | undefined][]) =>
  list.map(([number, title, mark]) => ({
    title,
    href: `/${title.toLowerCase()}`,
    ...(number && { number }),
    ...(mark && { mark }),
  }))
const city = (name: IndexCity['city'], meta: string, list: IndexCity['quests']): IndexCity => ({
  city: name,
  meta,
  quests: list,
})

const zones = [
  zone(
    'Alineamiento',
    [
      achievement('Guardia', {
        rows: '|1 2 3|11 12 13,14',
        cities: [
          city(
            'bonta',
            'Misiones 1 a 3',
            quests([1, 'Uno', '1'], [2, 'Dos', '2'], [3, 'Tres', '3']),
          ),
          city(
            'brakmar',
            'Misiones 1 a 2',
            // Dos finales para el segundo paso, después de su misión.
            quests(
              [1, 'Loco', '11'],
              [2, 'Espía', '12'],
              [2, 'Matar', '13 14'],
              [2, 'Pagar', '14 13'],
            ),
          ),
        ],
      }),
      achievement('Orden', {
        rows: '|21|22|31',
        order: true,
        cities: [
          city('bonta', 'Nivel 60', quests([undefined, 'Jiva', '21'], [undefined, 'Menalt', '22'])),
          city('brakmar', 'Nivel 60', quests([undefined, 'Djaul', '31'])),
        ],
      }),
    ],
    { cities: true },
  ),
]

const done = (...ids: number[]) =>
  localStorage.setItem(
    PROGRESS_KEY,
    JSON.stringify({
      ...readProgress(localStorage),
      quests: Object.fromEntries(ids.map((id) => [id, { o: 'done', at: 1 }])),
    }),
  )
const lin = { id: 'lin', name: 'Lin', server: 'Tal Kasha', head: null, readOnly: false }
const characters = (...list: { id: string; name: string }[]) =>
  localStorage.setItem(
    CHARACTER_KEY,
    JSON.stringify({ v: 1, active: 'lin', list: list.map((own) => ({ ...lin, ...own })) }),
  )

const $ = <T extends Element = HTMLElement>(selector: string) => document.querySelector<T>(selector)
const meta = (n: number, of: string) =>
  $(`.wm-goals:nth-of-type(${n}) .wm-goal__m [data-of="${of}"]`)?.textContent
const bar = () => $('.mt-zone b')?.textContent
const chosen = () => $<HTMLInputElement>('.wm-cities input:checked')!.value
const choose = (value: string) => $(`.wm-cities input[value="${value}"]`)!.click()
const row = (title: string) =>
  [...document.querySelectorAll<HTMLElement>('.wm-quests li')].find(
    (li) => li.querySelector('a')?.textContent === title,
  )!
const circle = (title: string) => row(title).querySelector<HTMLButtonElement>('.mt-do')!
const pressed = (title: string) => circle(title).getAttribute('aria-pressed') === 'true'
const stored = () => Object.keys(readProgress(localStorage).quests).map(Number)

async function start() {
  vi.resetModules()
  const island = await import('@/components/game/quest-done-island')
  island.startQuestDone()
  await vi.waitFor(() => expect($('.mt-zone')).not.toBeNull())
}

let team: Record<string, number[]> = {}
beforeEach(() => {
  team = {}
  vi.stubGlobal('fetch', async (_url: string, init?: RequestInit) =>
    Response.json(
      init?.method === 'POST'
        ? { now: Date.now() }
        : { profiles: Object.entries(team).map(([id, all]) => ({ id, done: all })) },
    ),
  )
  localStorage.clear()
  sessionStorage.clear()
  document.body.innerHTML = indexMarkup(zones)
})
afterEach(() => {
  vi.unstubAllGlobals()
  document.body.innerHTML = ''
})

describe('Alineamiento con un personaje', () => {
  it('sin nada hecho, lo del servidor y un círculo por misión, no por logro', async () => {
    characters(lin)
    await start()
    expect(meta(1, 'bonta')).toBe('Misiones 1 a 3')
    expect(bar()).toBe('Sin empezar')
    expect(document.querySelectorAll('.wm-quests .mt-do')).toHaveLength(10)
    expect($('.wm-goal > .mt-do')).toBeNull()
    expect(circle('Uno').getAttribute('aria-label')).toBe('Marcar «Uno» como hecha')
  })

  it('dice lo que falta de cada ciudad y cuánto lleva de la elegida', async () => {
    characters(lin, { id: 'kiwi', name: 'Kiwi' })
    done(1, 2, 11)
    await start()
    expect(meta(1, 'bonta')).toBe('Te falta 1 de 3 misiones')
    expect(meta(1, 'brakmar')).toBe('Te falta 1 de 2 misiones')
    expect(bar()).toBe('Lin lleva 2 de 3 misiones')
    choose('brakmar')
    expect(bar()).toBe('Lin lleva 1 de 2 misiones')
  })

  it('un paso con finales está con la misión y uno de ellos', async () => {
    done(11, 14)
    await start()
    expect([pressed('Espía'), pressed('Matar'), pressed('Pagar')]).toEqual([false, true, true])
    expect(meta(1, 'brakmar')).toBe('Te falta 1 de 2 misiones')
    circle('Espía').click()
    expect(meta(1, 'brakmar')).toBe('Completo')
    expect(bar()).toBe('Hiciste todas sus misiones')
    expect($('.wm-quests[data-of="brakmar"]')!.hasAttribute('data-done')).toBe(true)
  })

  it('marcar una misión la guarda para toda la web, y volver a tocarla la quita', async () => {
    await start()
    circle('Dos').click()
    expect(stored()).toEqual([2])
    expect(pressed('Dos')).toBe(true)
    circle('Dos').click()
    expect(pressed('Dos')).toBe(false)
  })

  it('de una orden basta con una misión', async () => {
    done(22)
    await start()
    expect(meta(2, 'bonta')).toBe('Completo')
    expect(meta(2, 'brakmar')).toBe('Nivel 60')
  })
})

describe('la ciudad del personaje', () => {
  it('sale la que lleva más avanzada', async () => {
    done(1, 11, 12, 13)
    await start()
    expect(chosen()).toBe('brakmar')
    expect(sessionStorage.getItem(METALOGROS_CITY_KEY)).toBeNull()
  })

  it('y la sigue si su progreso llega después, desde otro aparato', async () => {
    await start()
    expect(chosen()).toBe('bonta')
    done(11)
    window.dispatchEvent(new StorageEvent('storage', { key: PROGRESS_KEY }))
    expect(chosen()).toBe('brakmar')
    expect(bar()).toBe('Llevas 1 de 2 misiones')
  })

  it('la que eligió la persona no se cambia', async () => {
    sessionStorage.setItem(METALOGROS_CITY_KEY, 'bonta')
    done(11, 12, 13)
    await start()
    expect(chosen()).toBe('bonta')
  })

  it('elegir la otra no la devuelve al repintar', async () => {
    done(11, 12, 13)
    await start()
    choose('bonta')
    circle('Uno').click()
    expect(chosen()).toBe('bonta')
  })
})

it('con todo el equipo dice a quién le falta y cuenta lo que hicieron todos', async () => {
  characters(lin, { id: 'kiwi', name: 'Kiwi' })
  localStorage.setItem('ta-web:recent-characters', JSON.stringify(['*Tal Kasha', 'lin']))
  done(1, 2, 3)
  team = { kiwi: [1] }
  await start()
  await vi.waitFor(() => expect(bar()).toBe('1 de 3 misiones hechas por todos'))
  expect(meta(1, 'bonta')).toBe('Falta Kiwi')
  expect(meta(1, 'brakmar')).toBe('Misiones 1 a 2')
  expect([pressed('Uno'), pressed('Dos')]).toEqual([true, false])
})

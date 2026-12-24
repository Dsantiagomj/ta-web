// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'

import { AccountButton } from '@/components/site/AccountButton'
import {
  CHARACTER_KEY,
  type Character,
  PICK_CHARACTER_EVENT,
} from '@/lib/checklists/progress/character'

// PREM-1, S7, S23. «Personaje activo» en el menú de la cuenta: con dos o más personajes se elige
// de quién es el progreso que leen y marcan las checklists. El cambio lo hace switch.ts (su
// prueba es progress-sync-switch.test.ts); aquí se mira qué pide el botón y qué dice.
const startProgressSync = vi.hoisted(() => vi.fn())
vi.mock('@/lib/progress-sync/start', () => ({ startProgressSync }))
// Los trozos de Premium que esta prueba no mira: sin esto, llegaban al acabar y la rompían.
vi.mock('@/components/game/resume-island', () => ({ startResume: vi.fn() }))
vi.mock('@/components/game/team-island', () => ({ startTeam: vi.fn() }))
vi.mock('@/components/game/quest-done-island', () => ({ startQuestDone: vi.fn() }))
const switchCharacter = vi.hoisted(() => vi.fn())
vi.mock('@/lib/progress-sync/switch', () => ({ switchCharacter }))
// Con Premium el botón arranca las guías sin conexión, que aquí no se miran: sin esto su módulo
// puede seguir cargando cuando la prueba ya terminó.
vi.mock('@/lib/offline/start', () => ({ startOffline: vi.fn() }))
;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

const lin: Character = {
  id: 'lin',
  name: 'Lin',
  server: 'Tal Kasha',
  head: '/l.webp',
  readOnly: false,
}
const kiwi: Character = { id: 'kiwi', name: 'Kiwi', server: null, head: null, readOnly: false }

const characters = (active: string, list: Character[]) =>
  localStorage.setItem(CHARACTER_KEY, JSON.stringify({ v: 1, active, list }))

const member = {
  signedIn: true as const,
  name: 'Mariana',
  email: 'mariana@ejemplo.test',
  avatar: null,
  premium: true,
  plan: 'premium' as const,
  profiles: [],
}

let root: Root
let host: HTMLElement

async function mount() {
  vi.stubGlobal(
    'fetch',
    vi.fn(() => Promise.resolve(new Response('{}'))),
  )
  host = document.createElement('div')
  document.body.append(host)
  root = createRoot(host)
  await act(async () => root.render(<AccountButton member={member} />))
  await act(async () => {})
}

const trigger = () => host.querySelector<HTMLButtonElement>('button[aria-haspopup="dialog"]')!
const open = () => act(async () => trigger().click())
const radios = () => [...host.querySelectorAll<HTMLButtonElement>('.acct-pick .acct-char')]
const toast = () => document.querySelector('.toast[data-visible]')
const now = () => host.querySelector<HTMLButtonElement>('.acct-now')!
const pane = () => host.querySelector<HTMLElement>('.acct-pick')!
const main = () => host.querySelector<HTMLElement>('.acct-menu__main')!
const search = () => pane().querySelector<HTMLInputElement>('input[type="search"]')
const key = (target: Element, name: string) =>
  act(
    async () =>
      void target.dispatchEvent(
        new KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true }),
      ),
  )
const type = (value: string) =>
  act(async () => {
    const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!
    set.call(search(), value)
    search()!.dispatchEvent(new Event('input', { bubbles: true }))
  })
const more = ['Ana', 'Zoe', 'Brumario'].map((name) => ({ ...kiwi, id: name.toLowerCase(), name }))

beforeEach(() => {
  document.body.innerHTML = ''
  localStorage.clear()
  startProgressSync.mockReset()
  switchCharacter.mockReset()
})
afterEach(async () => {
  await act(async () => root?.unmount())
  vi.unstubAllGlobals()
  vi.useRealTimers()
})

// En la web baja al acercarse al botón, antes del clic.
beforeAll(async () => void (await import('@/components/site/AccountMenu')))

describe('«Personaje activo» en el menú de la cuenta', () => {
  it('con un solo personaje no sale la lista', async () => {
    characters('lin', [lin])
    await mount()
    await open()
    expect(host.querySelector('.acct-now')).toBeNull()
    expect(host.querySelector('.acct-pick')).toBeNull()
  })

  it('con dos, la lista marca el activo, y el avatar es su cara si no subiste imagen', async () => {
    characters('lin', [lin, { ...kiwi, readOnly: true }])
    await mount()
    expect(trigger().querySelector('img')?.getAttribute('src')).toBe('/l.webp')
    await open()
    expect(host.querySelector('.acct-pick__t')?.textContent).toBe('Personaje activo')
    expect(host.querySelector('[role="radiogroup"]')).not.toBeNull()
    expect(radios().map((r) => [r.textContent, r.getAttribute('aria-checked')])).toEqual([
      ['LinTal Kasha', 'true'],
      // El personaje de solo ver lleva el candado con su aviso.
      [
        'KKiwiSin Premium puedes ver este personaje, pero no editarlo ni guardar su progreso.',
        'false',
      ],
    ])
    expect(radios()[1]!.getAttribute('aria-describedby')).toBeTruthy()
  })

  it('elegir otro lo cambia, repinta la lista y lo dice; el aviso se va solo', async () => {
    characters('lin', [lin, kiwi])
    switchCharacter.mockImplementation(async (id: string) => {
      characters(id, [lin, kiwi])
      return 'ok'
    })
    await mount()
    await open()
    vi.useFakeTimers()
    await act(async () => radios()[1]!.click())

    expect(switchCharacter).toHaveBeenCalledWith('kiwi')
    expect(toast()?.textContent).toBe('Ahora ves el progreso de Kiwi.')
    await open()
    expect(radios().map((r) => r.getAttribute('aria-checked'))).toEqual(['false', 'true'])
    await act(async () => vi.advanceTimersByTime(4000))
    expect(toast()).toBeNull()
  })

  it('un aviso largo dura lo que se tarda en leerlo', async () => {
    characters('lin', [lin, kiwi])
    switchCharacter.mockResolvedValue('full')
    await mount()
    await open()
    vi.useFakeTimers()
    await act(async () => radios()[1]!.click())

    expect(toast()?.textContent).toContain('No queda espacio en este navegador')
    await act(async () => vi.advanceTimersByTime(6000))
    expect(toast()).not.toBeNull()
    await act(async () => vi.advanceTimersByTime(3000))
    expect(toast()).toBeNull()
  })

  it('elegir el que ya está no hace nada', async () => {
    characters('lin', [lin, kiwi])
    await mount()
    await open()
    await act(async () => radios()[0]!.click())
    expect(switchCharacter).not.toHaveBeenCalled()
    expect(toast()).toBeNull()
  })

  it.each([
    [
      'unsaved',
      'No pudimos guardar el progreso de este personaje. Revisa tu conexión e inténtalo otra vez.',
    ],
    ['failed', 'No pudimos cambiar de personaje. Inténtalo otra vez.'],
    ['busy', 'Termina de importar tu progreso antes de cambiar de personaje.'],
  ])('si el cambio sale %s, no cambia nada y lo dice', async (outcome, text) => {
    characters('lin', [lin, kiwi])
    switchCharacter.mockResolvedValue(outcome)
    await mount()
    await open()
    await act(async () => radios()[1]!.click())
    expect(toast()?.textContent).toBe(text)
    await open()
    expect(radios().map((r) => r.getAttribute('aria-checked'))).toEqual(['true', 'false'])
  })

  it('atiende el cambio que pide una checklist', async () => {
    characters('lin', [lin, kiwi])
    switchCharacter.mockResolvedValue('ok')
    await mount()
    const event = new CustomEvent(PICK_CHARACTER_EVENT, {
      detail: { id: 'kiwi' },
      cancelable: true,
    })
    await act(async () => void window.dispatchEvent(event))
    expect(event.defaultPrevented).toBe(true)
    expect(switchCharacter).toHaveBeenCalledWith('kiwi')
  })

  it('el cambio hecho en otra pestaña llega como storage y repinta', async () => {
    characters('lin', [lin, kiwi])
    await mount()
    characters('kiwi', [lin, kiwi])
    await act(async () => {
      window.dispatchEvent(new StorageEvent('storage', { key: CHARACTER_KEY }))
    })
    await open()
    expect(radios().map((r) => r.getAttribute('aria-checked'))).toEqual(['false', 'true'])
  })

  it('el menú enseña solo el activo, y «Cambiar» abre la lista en el mismo panel', async () => {
    characters('lin', [lin, kiwi])
    await mount()
    await open()
    expect(now().textContent).toBe('Personaje activo: LinTal KashaCambiar')
    // El activo ya se lee en su fila: no se repite bajo el nombre de la cuenta.
    expect(host.querySelector('.acct-menu__who .acct-menu__char')).toBeNull()
    expect(pane().inert).toBe(true)

    await act(async () => now().click())
    expect(pane().inert).toBe(false)
    expect(main().inert).toBe(true)
    expect(document.activeElement).toBe(radios()[0])
    expect(pane().querySelector('a')?.getAttribute('href')).toBe('/cuenta/personaje')

    await act(async () => pane().querySelector<HTMLButtonElement>('.acct-pick__back')!.click())
    expect(pane().inert).toBe(true)
    expect(document.activeElement).toBe(now())
  })

  it('Escape vuelve de la lista al menú, y otra vez lo cierra', async () => {
    characters('lin', [lin, kiwi])
    await mount()
    await open()
    await act(async () => now().click())
    await key(document.activeElement!, 'Escape')
    expect(host.querySelector('.acct-menu')).not.toBeNull()
    expect(document.activeElement).toBe(now())
    await key(document.activeElement!, 'Escape')
    expect(host.querySelector('.acct-menu')).toBeNull()
  })

  it('al volver a abrir el menú, empieza por el menú y no por la lista', async () => {
    characters('lin', [lin, kiwi])
    await mount()
    await open()
    await act(async () => now().click())
    await act(async () => trigger().click())
    await open()
    expect(pane().inert).toBe(true)
  })

  it('con cuatro personajes no hay buscador', async () => {
    characters('lin', [lin, kiwi, ...more.slice(0, 2)])
    await mount()
    await open()
    expect(search()).toBeNull()
    expect(pane().querySelector('.who-group')).toBeNull()
  })

  it('con el quinto hay buscador y los últimos usados van arriba', async () => {
    characters('lin', [lin, kiwi, ...more])
    localStorage.setItem('ta-web:recent-characters', '["lin","zoe"]')
    await mount()
    await open()
    expect([...pane().querySelectorAll('.who-group')].map((h) => h.textContent)).toEqual([
      'Recientes',
      'Los demás',
    ])
    const order = () => radios().map((r) => r.querySelector('b')!.textContent)
    expect(order()).toEqual(['Lin', 'Zoe', 'Ana', 'Brumario', 'Kiwi'])

    await act(async () => now().click())
    await type('bru')
    expect(order()).toEqual(['Brumario'])
    // El activo no está entre los resultados: el tabulador llega al primero.
    expect(radios()[0]!.tabIndex).toBe(0)
    await key(search()!, 'ArrowDown')
    expect(document.activeElement).toBe(radios()[0])

    await type('nadie')
    expect(radios()).toEqual([])
    expect(pane().querySelector('[role="status"]')?.textContent).toBe(
      'Ningún personaje coincide con «nadie».',
    )
    // Escape borra primero lo escrito.
    await key(search()!, 'Escape')
    expect(search()!.value).toBe('')
    expect(pane().inert).toBe(false)
    expect(order()).toHaveLength(5)
  })

  it('un personaje activo de solo ver lleva el candado también en su fila', async () => {
    characters('kiwi', [lin, { ...kiwi, readOnly: true }])
    await mount()
    await open()
    expect(now().getAttribute('aria-describedby')).toBeTruthy()
    expect(now().querySelector('[role="tooltip"]')?.textContent).toContain('Sin Premium')
  })
})

// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { AccountButton } from '@/components/site/AccountButton'
import { CHARACTER_KEY, type Character } from '@/lib/checklists/progress/character'
import { PICK_CHARACTER_EVENT } from '@/lib/site/account-events'

// PREM-1, S7, S23. «Personaje activo» en el menú de la cuenta: con dos o más personajes se elige
// de quién es el progreso que leen y marcan las checklists. El cambio lo hace switch.ts (su
// prueba es progress-sync-switch.test.ts); aquí se mira qué pide el botón y qué dice.
const startProgressSync = vi.hoisted(() => vi.fn())
vi.mock('@/lib/progress-sync/start', () => ({ startProgressSync }))
const switchCharacter = vi.hoisted(() => vi.fn())
vi.mock('@/lib/progress-sync/switch', () => ({ switchCharacter }))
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
const radios = () => [...host.querySelectorAll<HTMLButtonElement>('.acct-char')]
const toast = () => host.querySelector('.acct-toast')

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

describe('«Personaje activo» en el menú de la cuenta', () => {
  it('con un solo personaje no sale la lista', async () => {
    characters('lin', [lin])
    await mount()
    await open()
    expect(host.querySelector('.acct-chars')).toBeNull()
  })

  it('con dos, la lista marca el activo, y el avatar es su cara si no subiste imagen', async () => {
    characters('lin', [lin, { ...kiwi, readOnly: true }])
    await mount()
    expect(trigger().querySelector('img')?.getAttribute('src')).toBe('/l.webp')
    await open()
    expect(host.querySelector('.acct-chars__h')?.textContent).toBe('Personaje activo')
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
})

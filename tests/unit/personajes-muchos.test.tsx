// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { type Character } from '@/components/members/personaje/CharacterForm'
import { PersonajesList } from '@/components/members/personaje/PersonajesList'

// Desde 17 personajes la lista se aprieta: filas con la cabeza, los servidores plegados (abierto el
// del activo) y un buscador. Hasta 16, todos de pie y a la vista.

vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh: () => {} }) }))

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

const SERVERS = ['Tal Kasha', 'Dakal', 'Brial']
const people = (total: number): Character[] =>
  Array.from({ length: total }, (_, n) => ({
    id: `p${n}`,
    name: n === 4 ? 'Ñoño' : `Personaje ${n}`,
    isDefault: n === 0,
    breedId: n === 5 ? 9 : 4,
    gender: 'f',
    server: SERVERS[n % 3]!,
  }))

let host: HTMLElement
let root: Root

const $$ = (selector: string) => [...host.querySelectorAll<HTMLElement>(selector)]
const seen = () =>
  $$('.mb-char')
    .filter((card) => !card.closest('[hidden]'))
    .map((card) => card.querySelector('.mb-char__name')!.textContent)
const fold = (server: string) =>
  $$('.mb-chars__server button').find((b) => b.textContent?.startsWith(server))!
const search = () => host.querySelector<HTMLInputElement>('input[type="search"]')

async function type(value: string) {
  await act(async () => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(search(), value)
    search()!.dispatchEvent(new Event('input', { bubbles: true }))
  })
}

const render = (total: number) =>
  act(async () =>
    root.render(
      <PersonajesList initial={people(total)} premium lapsed={false} writableId={null} />,
    ),
  )

beforeEach(() => {
  host = document.createElement('div')
  document.body.replaceChildren(host)
  root = createRoot(host)
})

afterEach(() => act(() => root.unmount()))

describe('PersonajesList con muchos', () => {
  it('con 16, todos a la vista, de pie y sin buscador', async () => {
    await render(16)
    expect(seen()).toHaveLength(16)
    expect(search()).toBeNull()
    expect($$('.mb-chars__server button')).toHaveLength(0)
  })

  it('con 17, solo se abre el servidor del activo; los demás se abren al pulsarlos', async () => {
    await render(17)
    expect(seen()).toHaveLength(6)
    expect(fold('Tal Kasha').getAttribute('aria-expanded')).toBe('true')
    expect(fold('Dakal').getAttribute('aria-expanded')).toBe('false')
    expect(fold('Dakal').textContent).toBe('Dakal6')

    await act(async () => fold('Dakal').click())
    expect(seen()).toHaveLength(12)
    await act(async () => fold('Tal Kasha').click())
    expect(seen()).toHaveLength(6)
  })

  it('busca por nombre, clase o servidor, sin tildes, también en los plegados', async () => {
    await render(17)
    await type('nono')
    expect(seen()).toEqual(['Ñoño'])
    await type('ocra')
    expect(seen()).toEqual(['Personaje 5'])
    await type('brial personaje 2')
    expect(seen()).toEqual(['Personaje 2'])
    await type('nadie')
    expect(seen()).toEqual([])
    expect(host.textContent).toContain('No encontramos a nadie con ese nombre, clase o servidor.')
    await type('')
    expect(seen()).toHaveLength(6)
  })

  it('buscar no desmonta el formulario que está a medias', async () => {
    await render(17)
    await act(async () => $$('.mb-char__edit')[0]!.click())
    const draft = host.querySelector<HTMLInputElement>('.mb-char__editor:not([hidden]) .mb-input')!
    await type('ocra')
    expect(draft.isConnected).toBe(true)
  })
})

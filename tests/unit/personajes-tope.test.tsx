// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { type Character } from '@/components/members/personaje/CharacterForm'
import { PersonajesList } from '@/components/members/personaje/PersonajesList'

// SA-10: Premium llega hasta 99 personajes. Aquí la tarjeta es ligera: cada una monta su
// formulario con todas las clases, y pintar un centenar tarda segundos en happy-dom. La tarjeta
// de verdad la prueban personajes-list.test.tsx y personaje-card.test.tsx.
vi.mock('@/components/members/personaje/PersonajeCard', () => ({
  PersonajeCard: ({ character }: { character: { name: string } | null }) => (
    <p>{character?.name}</p>
  ),
}))

vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh: () => {} }) }))

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

const FULL = 'Llegaste al máximo de 99 personajes.'

const mk = (id: string, name: string, isDefault = false): Character => ({
  id,
  name,
  isDefault,
  breedId: 4,
  gender: 'f',
  server: 'Tal Kasha',
})
const many = (total: number) =>
  Array.from({ length: total }, (_, n) => mk(`p${n}`, `Personaje ${n}`, n === 0))

let host: HTMLElement
let root: Root
const fetchMock = vi.fn()

const $ = <T extends Element>(selector: string) => host.querySelector<T>(selector)
const button = (label: string) =>
  [...host.querySelectorAll('button')].find((b) => b.textContent === label)

async function setValue(el: HTMLInputElement | HTMLSelectElement, value: string) {
  await act(async () => {
    const proto = el instanceof HTMLSelectElement ? HTMLSelectElement : HTMLInputElement
    Object.getOwnPropertyDescriptor(proto.prototype, 'value')!.set!.call(el, value)
    el.dispatchEvent(
      new Event(el instanceof HTMLSelectElement ? 'change' : 'input', { bubbles: true }),
    )
  })
}

const render = (total: number) =>
  act(async () =>
    root.render(<PersonajesList initial={many(total)} premium lapsed={false} writableId={null} />),
  )

/** Abre «Crear otro personaje», lo rellena y lo manda. */
async function submitNew() {
  await act(async () => button('Crear otro personaje')!.click())
  const form = $<HTMLFormElement>('form')!
  await setValue(form.querySelector('input.mb-input')!, 'Nueva')
  await setValue(form.querySelector('select')!, 'Tal Kasha')
  await act(async () =>
    form.querySelector<HTMLInputElement>('input[type="radio"][name$="-breed"]')!.click(),
  )
  await act(async () => {
    form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }))
  })
}

beforeEach(() => {
  host = document.createElement('div')
  document.body.appendChild(host)
  root = createRoot(host)
  fetchMock.mockReset()
  vi.stubGlobal('fetch', fetchMock)
})

afterEach(() => {
  act(() => root.unmount())
  host.remove()
  vi.unstubAllGlobals()
})

describe('PersonajesList con Premium en el tope de personajes', () => {
  it('con 98 aún se puede crear otro', async () => {
    await render(98)

    expect(button('Crear otro personaje')).toBeDefined()
    expect($('.mb-lock--slot')).toBeNull()
  })

  it.each([99, 120])('con %i, el aviso va en el sitio del botón y sin enlace', async (total) => {
    await render(total)

    expect(button('Crear otro personaje')).toBeUndefined()
    expect($('.mb-lock--slot')?.textContent).toBe(FULL)
    expect($('.mb-lock--slot a')).toBeNull()
    expect(host.querySelectorAll('.mb-chars > li')).toHaveLength(total)
  })

  it('al crear el 99 lo anuncia y el foco pasa al aviso', async () => {
    await render(98)
    fetchMock.mockResolvedValueOnce(
      Response.json({ profile: mk('nuevo', 'La 99') }, { status: 201 }),
    )
    await submitNew()

    expect($('[role="status"]')?.textContent).toBe('Personaje creado.')
    expect($('.mb-lock--slot')?.textContent).toBe(FULL)
    await vi.waitFor(() => expect(document.activeElement).toBe($('.mb-lock--slot')))
  })

  it('el foco pasa al aviso aunque el fotograma llegue antes que el pintado', async () => {
    // Con un centenar de tarjetas, React puede tardar más que un fotograma.
    vi.stubGlobal('requestAnimationFrame', (run: FrameRequestCallback) => {
      run(0)
      return 0
    })
    await render(98)
    fetchMock.mockResolvedValueOnce(
      Response.json({ profile: mk('nuevo', 'La 99') }, { status: 201 }),
    )
    await submitNew()

    expect(document.activeElement).toBe($('.mb-lock--slot'))
  })

  it('si el servidor lo rechaza por el tope, el formulario dice la misma frase', async () => {
    await render(98)
    fetchMock.mockResolvedValueOnce(
      Response.json({ error: 'premium_profile_limit' }, { status: 403 }),
    )
    await submitNew()

    expect($('[role="alert"]')?.textContent).toBe(FULL)
  })
})

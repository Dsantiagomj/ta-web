// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { type Character } from '@/components/members/personaje/CharacterForm'
import { PersonajesList } from '@/components/members/personaje/PersonajesList'

// S23, S24: la lista de personajes por plan. Gratis, uno y el candado del hueco; Premium, todos
// y «Crear otro personaje»; Premium terminado, todos con solo el más antiguo editable.

vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh: () => {} }) }))

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

const mk = (id: string, name: string, isDefault = false): Character => ({
  id,
  name,
  isDefault,
  breedId: 4,
  gender: 'f',
  server: 'Tal Kasha',
})
const LIN = mk('a', 'Lin', true)
const MULA = mk('b', 'Mula de Lin')
const TOFU = mk('c', 'Tofu Bravo')

const READ_ONLY = 'Sin Premium puedes ver este personaje, pero no editarlo ni guardar su progreso.'
const SLOT = 'Tener más de un personaje es de Premium. Cada uno lleva su propio progreso.'

let host: HTMLElement
let root: Root
const fetchMock = vi.fn()

const $ = <T extends Element>(selector: string) => host.querySelector<T>(selector)
const $$ = (selector: string) => [...host.querySelectorAll<HTMLElement>(selector)]
const button = (label: string) =>
  [...host.querySelectorAll('button')].find(
    (b) =>
      (b.getAttribute('aria-label') ?? b.textContent) === label &&
      !b.closest('[hidden]') &&
      !b.hidden,
  )
const click = (el: Element | null | undefined) => act(async () => (el as HTMLElement).click())

async function setValue(el: HTMLInputElement | HTMLSelectElement, value: string) {
  await act(async () => {
    const proto = el instanceof HTMLSelectElement ? HTMLSelectElement : HTMLInputElement
    Object.getOwnPropertyDescriptor(proto.prototype, 'value')!.set!.call(el, value)
    el.dispatchEvent(
      new Event(el instanceof HTMLSelectElement ? 'change' : 'input', { bubbles: true }),
    )
  })
}

const render = (props: Parameters<typeof PersonajesList>[0]) =>
  act(async () => root.render(<PersonajesList {...props} />))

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

describe('PersonajesList gratis', () => {
  const free = { initial: [LIN], premium: false, lapsed: false, writableId: 'a' }

  it('una tarjeta, el lead de gratis y el candado del hueco, sin «Crear otro personaje»', async () => {
    await render(free)

    expect($$('.mb-char')).toHaveLength(1)
    expect($('.mb-lead')?.textContent).toBe('Tu progreso se guarda con tu personaje.')
    expect($('.mb-lock--slot')?.textContent).toContain(SLOT)
    expect(button('Editar personaje')).toBeDefined()
    expect(button('Crear otro personaje')).toBeUndefined()
    expect($('.mb-note')).toBeNull()
  })

  it('sin personaje sale el formulario abierto para crearlo, sin candado', async () => {
    await render({ ...free, initial: [], writableId: null })

    expect(button('Crear personaje')).toBeDefined()
    expect($('.mb-lock--slot')).toBeNull()
  })
})

describe('el primer personaje, creado desde aquí', () => {
  const assign = vi.fn()

  async function createFirst(premium: boolean) {
    assign.mockReset()
    vi.stubGlobal('location', { ...window.location, assign })
    await render({ initial: [], premium, lapsed: false, writableId: null })
    fetchMock.mockResolvedValueOnce(
      new Response(JSON.stringify({ profile: LIN }), {
        status: 201,
        headers: { 'content-type': 'application/json' },
      }),
    )
    const form = $<HTMLFormElement>('form')!
    await setValue(form.querySelector('input.mb-input')!, 'Lin')
    await setValue(form.querySelector('select')!, 'Tal Kasha')
    await click(form.querySelector('input[type="radio"][name$="-breed"]'))
    await act(async () => {
      form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }))
    })
  }

  it('con Premium pasa por la oferta de importar y vuelve aquí', async () => {
    await createFirst(true)
    expect(assign).toHaveBeenCalledWith('/cuenta/bienvenida?importar=a&next=%2Fcuenta%2Fpersonaje')
  })

  it('sin Premium se queda en la lista', async () => {
    await createFirst(false)
    expect(assign).not.toHaveBeenCalled()
    expect($('.mb-char__name')?.textContent).toBe('Lin')
  })
})

describe('PersonajesList con Premium', () => {
  const premium = {
    initial: [LIN, MULA, TOFU],
    premium: true,
    lapsed: false,
    writableId: null,
  }

  it('todos los personajes, cada uno con su «Editar personaje», y el lead de varios', async () => {
    await render(premium)

    expect($$('.mb-char')).toHaveLength(3)
    expect($('.mb-lead')?.textContent).toBe('Cada personaje guarda su progreso por separado.')
    expect($$('.mb-char__edit')).toHaveLength(3)
    // Ningún candado: los lápices de «Editar personaje» tienen la misma forma (UX-04).
    expect($$('.mb-ro__btn:not(.mb-char__edit)')).toHaveLength(0)
    expect($('.mb-lock--slot')).toBeNull()
    // Los editores no repiten id.
    const ids = $$('.mb-char__editor').map((el) => el.id)
    expect(new Set(ids).size).toBe(3)
  })

  it('«Crear otro personaje» abre el formulario sin duplicar el botón primario y crea por POST', async () => {
    await render({ ...premium, initial: [LIN] })
    const created = mk('d', 'Nueva')
    fetchMock.mockResolvedValueOnce(
      new Response(JSON.stringify({ profile: created }), {
        status: 201,
        headers: { 'content-type': 'application/json' },
      }),
    )

    await click(button('Crear otro personaje'))
    expect(button('Crear otro personaje')).toBeUndefined()
    expect(button('Crear personaje')).toBeDefined()

    const form = $$('form').find((f) => !f.closest('[hidden]'))!
    await setValue(form.querySelector('input.mb-input')!, 'Nueva')
    await setValue(form.querySelector('select')!, 'Tal Kasha')
    await click(form.querySelector('input[type="radio"][name$="-breed"]'))
    await act(async () => {
      form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }))
    })

    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit]
    expect(url).toBe('/api/personajes')
    expect(init.method).toBe('POST')
    expect($$('.mb-char__name').map((n) => n.textContent)).toEqual(['Lin', 'Nueva'])
    expect($$('[role="status"]').map((n) => n.textContent)).toContain('Personaje creado.')
    expect(button('Crear otro personaje')).toBeDefined()
  })
})

describe('PersonajesList con Premium terminado', () => {
  const lapsed = {
    initial: [LIN, MULA, TOFU],
    premium: false,
    lapsed: true,
    writableId: 'a',
  }

  it('la nota con el nombre del personaje editable y el candado del hueco', async () => {
    await render(lapsed)

    expect($('.mb-note.mb-note--warning strong')?.textContent).toBe('Tu Premium terminó')
    expect($('.mb-note')?.textContent).toContain('Lin, el primero que creaste')
    expect($('.mb-lead')?.textContent).toBe('Cada personaje guarda su progreso por separado.')
    expect($('.mb-lock--slot')?.textContent).toContain(SLOT)
  })

  it('solo el más antiguo tiene «Editar personaje»; los demás, un candado con la frase y sin etiqueta', async () => {
    await render(lapsed)

    expect($$('.mb-char__edit')).toHaveLength(1)
    const locks = $$('.mb-ro__btn:not(.mb-char__edit)')
    expect(locks).toHaveLength(2)
    for (const lock of locks) expect(lock.getAttribute('aria-label')).toBe(READ_ONLY)
    expect(locks.map((lock) => lock.nextElementSibling?.textContent)).toEqual([
      READ_ONLY,
      READ_ONLY,
    ])
    expect(host.textContent).not.toContain('Solo lectura')
    expect($$('.mb-chars__item--locked')).toHaveLength(2)
    // La frase va justo después del botón: se ve con :hover y :focus-visible del botón.
    expect(locks[0]!.nextElementSibling?.classList.contains('mb-ro__tip')).toBe(true)
  })
})

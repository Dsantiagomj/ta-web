// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'

import { JoinForm, type JoinCharacter } from '@/components/members/grupo/JoinForm'
import { SEAT_ID } from '@/components/members/grupo/seat'

// Con qué personaje se entra a un grupo: el elegido aparece en su sitio de la isla, que pinta el
// servidor fuera del formulario, y con muchos personajes se busca.
;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

const CLASSES = ['ocra-mujer', 'pandawa-hombre', 'sram-mujer']
const many = (n: number): JoinCharacter[] =>
  Array.from({ length: n }, (_, i) => ({
    id: `p${i + 1}`,
    name: i ? `Personaje ${i + 1}` : 'Nébula',
    detail: i ? 'Sram · Draconiros' : 'Ocra · Tal Kasha',
    head: `/img/game/cabezas/${CLASSES[i % 3]}.webp`,
  }))

let root: Root
beforeEach(() => {
  document.body.innerHTML = `<div id="form"></div><span id="${SEAT_ID}"></span>`
  root = createRoot(document.getElementById('form')!)
})
afterEach(() => act(() => root.unmount()))

const mount = (n: number) =>
  act(() =>
    root.render(
      <JoinForm code="AbCdEfGhIjKlMnOp" checklistHref="/silvestre" characters={many(n)} />,
    ),
  )
const seated = () =>
  [...document.querySelectorAll(`#${SEAT_ID} img`)].map((img) => img.getAttribute('src'))
const options = () => [...document.querySelectorAll<HTMLElement>('.gp-opt')]
const search = () => document.querySelector<HTMLInputElement>('input[type="search"]')
const type = (text: string) =>
  act(() => {
    const field = search()!
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(field, text)
    field.dispatchEvent(new Event('input', { bubbles: true }))
  })

describe('JoinForm', () => {
  it('el personaje elegido entra en su sitio, y el otro sale', () => {
    mount(3)
    expect(seated()).toEqual(['/img/game/cuerpos/ocra-mujer.avif'])
    act(() => options()[1]!.querySelector('input')!.click())
    expect(seated()).toEqual(['/img/game/cuerpos/pandawa-hombre.avif'])
  })

  it('un personaje sin clase no pone ninguna figura', () => {
    const [one] = many(1)
    act(() =>
      root.render(<JoinForm code="x" checklistHref="/s" characters={[{ ...one!, head: null }]} />),
    )
    expect(seated()).toEqual([])
    expect(options()).toHaveLength(1)
  })

  it.each([1, 6])('con %i no hay nada que buscar', (n) => {
    mount(n)
    expect(search()).toBeNull()
  })

  it('con 99 se busca por nombre, clase o servidor, y el elegido sigue elegido', () => {
    mount(99)
    expect(options()).toHaveLength(99)
    type('nebula ocra')
    const shown = () => options().filter((option) => !option.hidden)
    expect(shown().map((option) => option.querySelector('b')!.textContent)).toEqual(['Nébula'])
    type('personaje 42')
    expect(shown()).toHaveLength(1)
    expect(document.querySelector<HTMLInputElement>('input[type="radio"]:checked')!.value).toBe(
      'p1',
    )
    type('nadie')
    expect(shown()).toHaveLength(0)
    expect(document.querySelector('[role="status"]')?.textContent).toMatch(
      /^No encontramos a nadie/,
    )
  })

  it('Enter en la búsqueda no envía el formulario', () => {
    mount(7)
    const enter = new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true })
    act(() => void search()!.dispatchEvent(enter))
    expect(enter.defaultPrevented).toBe(true)
  })
})

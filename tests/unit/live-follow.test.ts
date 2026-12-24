// @vitest-environment happy-dom
import { afterEach, beforeEach, expect, it, vi } from 'vitest'

import { createFollow } from '@/components/live/follow'

// Seguir la conversación abierta de cada parte de la página (el tablero, los intercambios).

function thread(): HTMLElement {
  const root = document.createElement('div')
  root.innerHTML = '<ol class="tb-msgs"><li>Hola</li></ol>'
  document.body.append(root)
  return root
}
const arrives = (root: HTMLElement) =>
  root.querySelector('.tb-msgs')!.append(document.createElement('li'))

beforeEach(() => document.body.replaceChildren())
afterEach(() => void vi.restoreAllMocks())

it('con las dos a la vista, cada una dice lo suyo', async () => {
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockReturnValue({
    top: innerHeight + 200,
  } as DOMRect)
  const say = vi.fn()
  const [board, trades] = [thread(), thread()]
  const [one, other] = [createFollow('En el tablero.'), createFollow('En un intercambio.')]
  one.follow(board, say)
  other.follow(trades, say)
  arrives(board)
  arrives(trades)
  await vi.waitFor(() =>
    expect(say.mock.calls.flat().sort()).toEqual(['En el tablero.', 'En un intercambio.']),
  )
})

it('dejar una no deja la otra', async () => {
  const scrolled = vi.spyOn(Element.prototype, 'scrollIntoView')
  const [board, trades] = [thread(), thread()]
  const [one, other] = [createFollow(''), createFollow('')]
  one.follow(board, vi.fn())
  other.follow(trades, vi.fn())
  one.unfollow()
  arrives(board)
  arrives(trades)
  await vi.waitFor(() => expect(scrolled).toHaveBeenCalledOnce())
  expect(scrolled.mock.instances[0]).toBe(trades.querySelector('li:last-child'))
})

it('si se borra lo último, no es un mensaje nuevo', async () => {
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockReturnValue({
    top: innerHeight + 200,
  } as DOMRect)
  const say = vi.fn()
  const root = thread()
  arrives(root)
  createFollow('Más abajo.').follow(root, say)
  root.querySelector('li:last-child')!.remove()
  await new Promise((done) => setTimeout(done, 20))
  expect(say).not.toHaveBeenCalled()
})

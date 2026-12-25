// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'

import { useNotices } from '@/components/site/use-notices'

// Dónde sale cada aviso: en cualquier página menos en las que ya enseñan eso mismo.

let path = '/'
vi.mock('next/navigation', () => ({ usePathname: () => path }))
const board = { latest: { id: 'r1' } }
const trades = { latest: { id: 't1' } }
vi.mock('@/components/board/use-news', () => ({ useNews: () => board }))
vi.mock('@/components/trades/use-news', () => ({ useTradeNews: () => trades }))
vi.mock('@/components/board/ReplyNotice', () => ({ ReplyNotice: () => <p>tablero</p> }))
vi.mock('@/components/trades/TradeNotice', () => ({ TradeNotice: () => <p>intercambios</p> }))

const Notices = () => useNotices({} as Parameters<typeof useNotices>[0])

let root: Root
beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  document.body.innerHTML = '<div></div>'
  root = createRoot(document.querySelector('div')!)
})
afterEach(() => {
  act(() => root.unmount())
  vi.unstubAllGlobals()
})

const show = async (at: string) => {
  path = at
  await act(async () => {
    root.render(<Notices />)
    await vi.dynamicImportSettled()
  })
  return [...document.querySelectorAll('p')].map((one) => one.textContent)
}

it.each([
  ['/', ['tablero', 'intercambios']],
  ['/tablero', ['intercambios']],
  ['/intercambios', ['tablero']],
  // «Resumen» ya lo dice todo en «Pendiente de ti».
  ['/cuenta', []],
  ['/cuenta/perfil', ['tablero', 'intercambios']],
])('en %s salen los que esa página no enseña', async (at, shown) => {
  expect(await show(at)).toEqual(shown)
})

it('al salir de «Resumen» salen los que esperaban', async () => {
  expect(await show('/cuenta')).toEqual([])
  expect(await show('/')).toEqual(['tablero', 'intercambios'])
})

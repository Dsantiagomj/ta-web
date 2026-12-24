// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'

import { ReplyNotice } from '@/components/board/ReplyNotice'
import { TradeNotice } from '@/components/trades/TradeNotice'

// «Bruma aceptó tu oferta» (C2; DESIGN.md, Soul trades). Cuánto se queda y qué recuerda es del aviso que
// comparte con el tablero (board-reply-notice.test.tsx).
;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

const ACCEPTED = { id: 'e1', trade: 't1', kind: 'accept', name: 'Bruma', head: null, body: null }
const REPLY = { id: 'm1', post: 'a1', target: 'Kralamar', name: 'Nox', head: null, body: 'Voy.' }
let root: Root
const shown = () =>
  [...document.querySelectorAll('.tb-ping[data-visible]')].map(
    (one) => one.querySelector('[role="status"]')!.textContent,
  )

async function mount(node: React.ReactNode) {
  root = createRoot(document.createElement('div'))
  await act(async () => root.render(node))
}
beforeEach(() => {
  vi.useFakeTimers()
  localStorage.clear()
  sessionStorage.clear()
  document.body.innerHTML = ''
})
afterEach(async () => {
  await act(async () => root.unmount())
  vi.useRealTimers()
})

it('dice quién y qué toca ahora, y lleva al cambio sin dejar una vuelta de otro día', async () => {
  sessionStorage.setItem('ta-web:tablero-intercambios-vuelta', '{}')
  await mount(<TradeNotice latest={ACCEPTED} />)
  expect(shown()).toEqual(['Bruma aceptó tu ofertaQueden para hacerlo en el juego.'])
  const open = document.querySelector<HTMLAnchorElement>('.tb-ping a')!
  expect(open.getAttribute('href')).toBe('/intercambios?ver=mios&cambio=t1')
  open.addEventListener('click', (event) => event.preventDefault())
  await act(async () => open.click())
  expect(sessionStorage.length).toBe(0)
})

it('un mensaje enseña lo que dice', async () => {
  await mount(<TradeNotice latest={{ ...ACCEPTED, kind: 'message', body: 'Hoy a las 9' }} />)
  expect(shown()).toEqual(['Bruma te escribióHoy a las 9'])
})

it('un paso que esta página no conoce no sale ni queda como avisado', async () => {
  await mount(<TradeNotice latest={{ ...ACCEPTED, kind: 'del-futuro' }} />)
  expect(shown()).toEqual([])
  expect(localStorage.length).toBe(0)
})

it('no tapa el del tablero: espera a que se vaya', async () => {
  const both = (latest: typeof ACCEPTED) => (
    <>
      <ReplyNotice latest={REPLY} />
      <TradeNotice latest={latest} />
    </>
  )
  await mount(both(ACCEPTED))
  expect(shown()).toEqual(['Nox te respondióKralamarVoy.'])
  expect(localStorage.getItem('ta-web:tablero-intercambios-aviso')).toBeNull()
  await act(async () => vi.advanceTimersByTime(12_000))
  expect(shown()).toEqual([])
  await act(async () => root.render(both({ ...ACCEPTED, id: 'e2' })))
  expect(shown()).toEqual(['Bruma aceptó tu ofertaQueden para hacerlo en el juego.'])
})

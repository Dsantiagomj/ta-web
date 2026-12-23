// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'

import { ReplyNotice } from '@/components/board/ReplyNotice'

// «Bruma te respondió» (C1; DESIGN.md, Notice board): una vez cada respuesta, y se va sola.
;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

const REPLY = {
  id: 'm1',
  post: 'a1',
  target: 'Guarida de Kralamar',
  name: 'Bruma',
  head: '/img/game/cabezas/aniripsa-mujer.webp',
  body: 'Voy contigo.',
}
let root: Root
const notice = () => document.querySelector<HTMLElement>('.tb-ping')!
const visible = () => notice().hasAttribute('data-visible')
const pass = (ms: number) => act(async () => vi.advanceTimersByTime(ms))

async function mount(reply = REPLY) {
  root = createRoot(document.createElement('div'))
  await act(async () => root.render(<ReplyNotice reply={reply} />))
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
  vi.restoreAllMocks()
})

it('dice quién, en qué y qué, y lleva a la conversación sin dejar una vuelta de otro día', async () => {
  sessionStorage.setItem('ta-web:tablero-vuelta', '{}')
  await mount()
  expect(visible()).toBe(true)
  expect(notice().querySelector('[role="status"]')!.textContent).toBe(
    'Bruma te respondióGuarida de KralamarVoy contigo.',
  )
  const open = notice().querySelector('a')!
  expect(open.getAttribute('href')).toBe('/tablero?ver=mios&anuncio=a1')
  open.addEventListener('click', (event) => event.preventDefault())
  await act(async () => open.click())
  expect(sessionStorage.getItem('ta-web:tablero-vuelta')).toBeNull()
})

it('sale una vez cada respuesta', async () => {
  await mount()
  await act(async () => root.unmount())
  await mount()
  expect(visible()).toBe(false)
  await act(async () => root.unmount())
  await mount({ ...REPLY, id: 'm2' })
  expect(visible()).toBe(true)
})

it('se va sola a los 12 segundos, pero no mientras se mira', async () => {
  await mount()
  await act(async () => notice().dispatchEvent(new Event('pointerover', { bubbles: true })))
  await pass(20_000)
  expect(visible()).toBe(true)
  await act(async () => notice().dispatchEvent(new Event('pointerout', { bubbles: true })))
  await pass(11_000)
  expect(visible()).toBe(true)
  await pass(1_000)
  expect(visible()).toBe(false)
})

it('«Luego» la quita y deja el foco en la cuenta', async () => {
  document.body.innerHTML = '<button class="acct-btn"></button>'
  await mount()
  await act(async () => notice().querySelector('button')!.click())
  expect(visible()).toBe(false)
  expect(document.activeElement).toBe(document.querySelector('.acct-btn'))
})

it('con una hoja abierta encima espera a la página siguiente', async () => {
  vi.spyOn(document, 'querySelector').mockImplementationOnce(() => document.createElement('dialog'))
  await mount()
  expect(visible()).toBe(false)
  expect(localStorage.length).toBe(0)
})

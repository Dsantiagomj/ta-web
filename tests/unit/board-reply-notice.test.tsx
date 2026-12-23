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

const ADDED = {
  id: 'a2:1',
  post: 'a2',
  target: 'Muestreo',
  name: 'Kiwi',
  head: '/img/game/cabezas/pandawa-hombre.webp',
}

async function mount(latest: typeof REPLY | undefined = REPLY, added?: typeof ADDED) {
  root = createRoot(document.createElement('div'))
  await act(async () => root.render(<ReplyNotice latest={latest} added={added} />))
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

it('dice quién te sumó antes que la última respuesta, y cada cosa una sola vez', async () => {
  const said = () => (visible() ? notice().querySelector('b')!.textContent : null)
  const pages = []
  for (const [latest, added] of [
    [REPLY, ADDED],
    [REPLY, ADDED],
    [REPLY, ADDED],
    // Leída la respuesta, vuelve a llegar lo que ya se avisó.
    [undefined, ADDED],
    [undefined, { ...ADDED, id: 'a2:2' }],
  ] as const) {
    root = createRoot(document.createElement('div'))
    await act(async () => root.render(<ReplyNotice latest={latest} added={added} />))
    pages.push(said())
    if (pages.length < 5) await act(async () => root.unmount())
  }
  expect(pages).toEqual([
    'Kiwi te sumó al grupo',
    'Bruma te respondió',
    null,
    null,
    'Kiwi te sumó al grupo',
  ])
  expect(notice().querySelector('[role="status"]')!.textContent).toBe(
    'Kiwi te sumó al grupoMuestreoYa vas en el grupo. Acuerden la hora en la conversación.',
  )
  expect(notice().querySelector('a')!.getAttribute('href')).toBe('/tablero?ver=mios&anuncio=a2')
})

it('ya montado, sale con lo que llega nuevo y no con lo mismo leído otra vez', async () => {
  const update = (latest: typeof REPLY, added?: typeof ADDED) =>
    act(async () => root.render(<ReplyNotice latest={latest} added={added} />))
  const said = () => notice().querySelector('b')!.textContent
  await mount(REPLY, ADDED)
  // Se volvió a leer lo mismo: sigue lo que se está viendo.
  await update({ ...REPLY }, { ...ADDED })
  expect(said()).toBe('Kiwi te sumó al grupo')
  await pass(11_000)
  await update({ ...REPLY, id: 'm2', name: 'Tilo' }, { ...ADDED })
  expect(said()).toBe('Tilo te respondió')
  // Lo nuevo tiene su tiempo entero.
  await pass(11_000)
  expect(visible()).toBe(true)
  await pass(1_000)
  expect(visible()).toBe(false)
  await update({ ...REPLY, id: 'm3' })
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

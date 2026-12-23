import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { expect, vi } from 'vitest'

import { BoardSlots } from '@/components/board/BoardSlots'
import type { BoardSummary } from '@/components/board/types'
import type { MeProfile } from '@/lib/site/me'

import { boardPost } from './board-fixtures'

// El tablero montado en una página de mentira, con lo que responde el servidor a cada petición
// (board-slots.test.tsx y board-panel.test.tsx). Quien lo usa va con happy-dom.
;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

export const SUMMARY: BoardSummary = {
  server: 'Tal Kasha',
  places: {
    'paso-a': {
      count: 2,
      faces: ['/img/game/cabezas/ocra-mujer.webp'],
      mine: false,
      unread: false,
    },
  },
}

const quest = {
  kind: 'quest',
  ref: '1601',
  name: 'El barbero de Anutropía',
  level: 200,
  places: [],
} as const
export const PLACE = {
  kind: 'step',
  checklist: 'Nebuloso',
  step: 9,
  name: 'El rey y yo',
  href: '/checklist-nebuloso#paso-9',
  targets: [boardPost().target, quest],
}

export const checklist = `
  <div data-board-checklist="checklist-nebuloso">
    <article class="ck-step" data-step="1" data-open><span data-board-step="paso-a"></span></article>
  </div>`

/** Quien mira: Lin, una sram de Tal Kasha. */
export const LIN: MeProfile = {
  id: 'lin',
  name: 'Lin',
  isDefault: true,
  breedId: 4,
  gender: 'f',
  server: 'Tal Kasha',
  head: '/img/game/cabezas/sram-mujer.webp',
  readOnly: false,
}
type Who = {
  premium?: boolean
  unread?: number
  profiles?: MeProfile[]
  levels?: Record<string, number>
}

let root: Root

/** Lo que responde el servidor, por «MÉTODO /ruta»; vale el comienzo más largo. */
export const answers = new Map<string, () => Response | Promise<Response>>()
/** Las direcciones que se leyeron. */
export const asked: string[] = []
/** Lo que se escribió: «MÉTODO /ruta» y lo que llevaba. */
export const sent: [string, unknown][] = []

export const json =
  (body: unknown, status = 200) =>
  () =>
    status === 204 ? new Response(null, { status }) : Response.json(body, { status })

/** Una respuesta que llega cuando la prueba quiere. */
export function late(body: unknown, status = 200) {
  let send = () => {}
  const wait = new Promise<void>((done) => {
    send = done
  })
  return {
    answer: () => wait.then(json(body, status)),
    arrive: () =>
      act(async () => {
        send()
        await new Promise((done) => setTimeout(done, 5))
      }),
  }
}

export function serve() {
  asked.length = 0
  sent.length = 0
  answers.clear()
  answers.set('GET /api/tablero/resumen', json(SUMMARY))
  answers.set('GET /api/tablero/mios', json({ posts: [] }))
  answers.set('GET /api/tablero?', json({ posts: [boardPost()], next: null, place: PLACE }))
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string, init?: RequestInit) => {
      const method = init?.method ?? 'GET'
      if (method === 'GET') asked.push(url)
      else sent.push([`${method} ${url}`, init?.body ? JSON.parse(String(init.body)) : undefined])
      const [, answer] = [...answers]
        .filter(([start]) => `${method} ${url}`.startsWith(start))
        .sort(([a], [b]) => b.length - a.length)[0] ?? [null, json({ error: 'sin respuesta' }, 500)]
      return answer()
    }),
  )
}

export async function mount(
  page: string,
  { premium = false, unread = 0, profiles = [LIN], levels = { lin: 200 } }: Who = {},
) {
  document.body.innerHTML = page
  const host = document.createElement('div')
  document.body.append(host)
  root = createRoot(host)
  await act(async () =>
    root.render(
      <BoardSlots premium={premium} unread={unread} profiles={profiles} levels={levels} />,
    ),
  )
}

export async function unmount() {
  await act(async () => root.unmount())
  vi.unstubAllGlobals()
}

export const button = (slot = '[data-board-step]') =>
  document.querySelector<HTMLButtonElement>(`${slot} button`)
export const panel = () => document.querySelector<HTMLDialogElement>('dialog.tb-panel')
export const inPanel = (name: string) =>
  [...panel()!.querySelectorAll('button')].find(
    (one) => (one.getAttribute('aria-label') ?? one.textContent) === name,
  )!
export const press = (element: HTMLElement) => act(async () => element.click())
export const key = (name: string) =>
  act(async () => {
    document.activeElement!.dispatchEvent(
      new KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true }),
    )
  })
/** Espera a que el panel diga algo. */
export const says = (text: string) =>
  vi.waitFor(() => act(async () => expect(panel()!.textContent).toContain(text)))

/** Escribe en un campo como lo haría el teclado. */
export const type = (field: Element, value: string) =>
  act(async () => {
    const set = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(field), 'value')!.set!
    set.call(field, value)
    field.dispatchEvent(
      new Event(field instanceof HTMLSelectElement ? 'change' : 'input', { bubbles: true }),
    )
  })

/** El trozo del panel llega con `import()`. */
export async function openPanel() {
  await press(button() ?? button('[data-board-guide]')!)
  await vi.waitFor(() => act(async () => expect(panel()?.open).toBe(true)))
}

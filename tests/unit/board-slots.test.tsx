// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'

import { BoardSlots } from '@/components/board/BoardSlots'
import type { BoardSummary } from '@/components/board/types'

import { boardPost } from './board-fixtures'

// El tablero en un paso y en una guía (C1; DESIGN.md, Notice board): el botón, con una sola
// petición por página, y el panel que abre, con los anuncios de ese sitio y los propios.
;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

const SUMMARY: BoardSummary = {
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
const PLACE = {
  kind: 'step',
  checklist: 'Nebuloso',
  step: 9,
  name: 'El rey y yo',
  href: '/checklist-nebuloso#paso-9',
  targets: [],
}

let root: Root
/** Lo que responde el servidor a cada dirección, por su comienzo. */
let answers: [string, () => Response][]
let asked: string[]

const json =
  (body: unknown, status = 200) =>
  () =>
    Response.json(body, { status })

const checklist = `
  <div data-board-checklist="checklist-nebuloso">
    <article class="ck-step" data-step="1" data-open><span data-board-step="paso-a"></span></article>
  </div>`
const guide = '<header class="qhead"><span data-board-guide="el-barbero"></span></header>'

async function mount(page: string, unread = false) {
  document.body.innerHTML = page
  const host = document.createElement('div')
  document.body.append(host)
  root = createRoot(host)
  await act(async () => root.render(<BoardSlots premium={false} unread={unread} />))
}

const button = (slot = '[data-board-step]') =>
  document.querySelector<HTMLButtonElement>(`${slot} button`)
const panel = () => document.querySelector<HTMLDialogElement>('dialog.tb-panel')
const inPanel = (name: string) =>
  [...panel()!.querySelectorAll('button')].find((one) => one.textContent === name)!
const press = (element: HTMLElement) => act(async () => element.click())
/** El trozo del panel llega con `import()`. */
async function openPanel() {
  await press(button() ?? button('[data-board-guide]')!)
  await vi.waitFor(() => act(async () => expect(panel()?.open).toBe(true)))
}

// En frío, el primer `import()` tarda más que lo que espera una prueba.
beforeAll(() => import('@/components/board/BoardPanel'))

beforeEach(() => {
  asked = []
  answers = [
    ['/api/tablero/resumen', json(SUMMARY)],
    ['/api/tablero/mios', json({ posts: [] })],
    ['/api/tablero?', json({ posts: [boardPost()], next: null, place: PLACE })],
  ]
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string) => {
      asked.push(url)
      return answers.find(([start]) => url.startsWith(start))![1]()
    }),
  )
})

afterEach(async () => {
  await act(async () => root.unmount())
  vi.unstubAllGlobals()
})

describe('el botón', () => {
  it('en una checklist, una petición dice quién busca gente en cada paso', async () => {
    await mount(checklist)
    expect(asked).toEqual(['/api/tablero/resumen?checklist=checklist-nebuloso'])
    expect(button()?.textContent).toBe('2 buscan gente')
    expect(button()?.getAttribute('aria-label')).toBe('2 buscan gente para este paso')
    expect(button()?.getAttribute('aria-expanded')).toBe('false')
    expect(button()?.querySelectorAll('.tb-face img')).toHaveLength(1)
  })

  it('en una guía sin nadie, invita a buscar gente', async () => {
    answers[0] = ['/api/tablero/resumen', json({ server: 'Tal Kasha', places: {} })]
    await mount(guide)
    expect(asked).toEqual(['/api/tablero/resumen?guide=el-barbero'])
    expect(button('[data-board-guide]')?.getAttribute('aria-label')).toBe(
      'Buscar gente para esta misión',
    )
  })

  it.each([401, 404])('con un %d aquí no hay tablero: no pinta nada', async (status) => {
    answers[0] = ['/api/tablero/resumen', json({ error: 'not_found' }, status)]
    await mount(checklist)
    expect(button()).toBeNull()
  })

  it('si el resumen falla, el botón sale igual: el panel dirá lo que pase', async () => {
    answers[0] = ['/api/tablero/resumen', json({}, 500)]
    await mount(checklist)
    expect(button()?.textContent).toBe('Buscar gente')
  })

  it('un paso que llega después, al abrirlo, tiene el suyo sin otra petición', async () => {
    await mount(checklist)
    await act(async () => {
      const step = document.createElement('article')
      step.className = 'ck-step'
      step.innerHTML = '<span data-board-step="paso-b"></span>'
      document.querySelector('[data-board-checklist]')!.append(step)
      step.toggleAttribute('data-open', true)
    })
    expect(button('[data-board-step="paso-b"]')?.textContent).toBe('Buscar gente')
    expect(asked).toHaveLength(1)
  })
})

describe('el panel', () => {
  it('abre los anuncios del paso, en el servidor del personaje, con el foco en su título', async () => {
    await mount(checklist)
    await openPanel()
    expect(asked[1]).toBe('/api/tablero?place=step%3Apaso-a&server=Tal+Kasha')
    await vi.waitFor(() => act(async () => expect(panel()!.textContent).toContain('Kiwi')))
    expect(document.activeElement?.textContent).toBe('Buscar gente')
    expect(button()?.getAttribute('aria-expanded')).toBe('true')
    const text = panel()!.textContent
    expect(text).toContain('Paso 9 · El rey y yo')
    expect(text).toContain('En Tal Kasha')
    expect(text).toContain('Pandawa · Niv. 200')
    expect(text).toContain('Mazmorra: Rey Nidas')
    expect(text).toContain('Faltan 2')
    expect(text).toContain('Caduca en 3 días')
  })

  it('Escape lo cierra y el foco vuelve al botón', async () => {
    await mount(checklist)
    await openPanel()
    await act(async () => {
      document.activeElement!.dispatchEvent(
        new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }),
      )
    })
    expect(panel()!.open).toBe(false)
    expect(document.activeElement).toBe(button())
    expect(document.documentElement.dataset.boardPanel).toBeUndefined()
  })

  it('«Los míos» enseña qué se busca, y vacío lo explica', async () => {
    await mount(checklist)
    await openPanel()
    await press(inPanel('Los míos'))
    await vi.waitFor(() =>
      act(async () =>
        expect(panel()!.textContent).toContain(
          'Todavía no tienes conversaciones. Aquí quedan los anuncios que respondas.',
        ),
      ),
    )
    answers[1] = ['/api/tablero/mios', json({ posts: [boardPost({ mine: true, unread: true })] })]
    await press(inPanel('Este paso'))
    await press(inPanel('Los míos'))
    await vi.waitFor(() =>
      act(async () => expect(panel()!.textContent).toContain('Mazmorra · Nebuloso, paso 9')),
    )
    expect(panel()!.textContent).toContain('Te respondieron')
  })

  it('«Los míos» lleva un punto si hay respuestas sin leer', async () => {
    await mount(checklist, true)
    await openPanel()
    expect(panel()!.querySelector('.tb-seg [aria-label="Con respuestas nuevas"]')).not.toBeNull()
  })

  it('sin nadie lo dice, y si no carga deja reintentar', async () => {
    answers[2] = ['/api/tablero?', json({}, 500)]
    await mount(checklist)
    await openPanel()
    await vi.waitFor(() =>
      act(async () =>
        expect(panel()!.querySelector('[role="alert"]')?.textContent).toContain(
          'No se pudieron cargar los anuncios.',
        ),
      ),
    )
    answers[2] = ['/api/tablero?', json({ posts: [], next: null, place: PLACE })]
    await press(inPanel('Reintentar'))
    await vi.waitFor(() =>
      act(async () =>
        expect(panel()!.textContent).toContain('Todavía nadie busca gente para este paso.'),
      ),
    )
  })

  it('con más de una página, pide la siguiente y no repite lo que ya está', async () => {
    answers[2] = ['/api/tablero?', json({ posts: [boardPost()], next: 'c1', place: PLACE })]
    await mount(checklist)
    await openPanel()
    await vi.waitFor(() => act(async () => expect(inPanel('Ver más anuncios')).toBeDefined()))
    const second = boardPost({ id: 'a2', author: { ...boardPost().author, name: 'Tormo' } })
    answers[2] = ['/api/tablero?', json({ posts: [boardPost(), second], next: null })]
    await press(inPanel('Ver más anuncios'))
    expect(asked.at(-1)).toContain('cursor=c1')
    expect(panel()!.querySelectorAll('.tb-ad')).toHaveLength(2)
    expect(inPanel('Ver más anuncios')).toBeUndefined()
  })

  it('con el panel abierto, elegir otro paso enseña los suyos', async () => {
    await mount(
      checklist.replace(
        '</div>',
        '<article class="ck-step"><span data-board-step="paso-b"></span></article></div>',
      ),
    )
    await openPanel()
    await act(async () => {
      const [first, second] = document.querySelectorAll('.ck-step')
      first!.removeAttribute('data-open')
      second!.toggleAttribute('data-open', true)
    })
    expect(asked.at(-1)).toContain('place=step%3Apaso-b')
  })
})

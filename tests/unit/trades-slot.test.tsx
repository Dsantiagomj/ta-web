// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

// Ya bajados: su primera carga tarda más que la espera de una prueba.
import '@/components/trades/OfferForm'
import '@/components/trades/Trade'
import '@/components/trades/TradePanel'
import { TradeSlot } from '@/components/trades/TradeSlot'
import { followProgress, type ProgressView } from '@/lib/checklists/progress/follow'
import { setSoul } from '@/lib/checklists/progress/souls'
import { showSouls, soulCardsAdded } from '@/lib/checklists/progress/souls-shown'
import { updateProgress } from '@/lib/checklists/progress/store'

import { answers, asked, json, press } from './board-harness'
import { LIN, owned, tradeCard } from './trades-fixtures'
import { ocreList, remember, serveTrades, SUMMARY, switchTo } from './trades-harness'

// «Cambiar almas» en la lista del Ocre (C2; DESIGN.md, Soul trades): el botón, lo que dicen las tarjetas
// y el panel. Las tarjetas son HTML del servidor.

let root: Root
/** Hace de la isla de la lista, que dice qué almas se ven marcadas (souls-ui.ts). */
let island: ProgressView
const news = { unread: 0, turns: 0 }

async function mount({ premium = true, turns = 0 } = {}) {
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: query.includes('min-width'),
    addEventListener: () => {},
    removeEventListener: () => {},
  }))
  document.body.innerHTML = ocreList
  island?.stop()
  island = followProgress(localStorage, () => showSouls(island.progress))
  showSouls(island.progress)
  const host = document.createElement('div')
  document.body.append(host)
  root = createRoot(host)
  const slot = document.querySelector<HTMLElement>('[data-trades]')!
  await act(async () =>
    root.render(<TradeSlot slot={slot} premium={premium} news={{ ...news, turns }} />),
  )
}
const open = () => document.querySelector<HTMLButtonElement>('[data-trades] button')
const panel = () => document.querySelector<HTMLDialogElement>('dialog.tb-panel')
const card = (id: number) => document.querySelector<HTMLElement>(`.sl-soul[data-soul="${id}"]`)!
const mark = (id: number) => card(id).querySelector<HTMLElement>('[data-it-mark]')
const until = (check: () => void) =>
  vi.waitFor(async () => {
    await act(async () => new Promise((resolve) => setTimeout(resolve, 10)))
    check()
  })
const says = (text: string) => until(() => expect(panel()?.textContent).toContain(text))

beforeEach(() => {
  serveTrades()
  remember({ progress: owned({ 3: 2 }) })
})
afterEach(async () => {
  await act(async () => root.unmount())
  island.stop()
  showSouls(null)
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

describe('el botón y las tarjetas', () => {
  it('dice con cuánta gente se encaja, y cada tarjeta lo suyo', async () => {
    await mount()
    expect(open()!.textContent).toBe('1 persona encaja contigo')
    expect(mark(1)!.textContent).toBe('La ofrece 1')
    expect(mark(1)!.getAttribute('aria-label')).toBe('La ofrece 1: Cráneo Real')
    expect(mark(3)!.textContent).toBe('Ofreces 1')
    expect(mark(2)).toBeNull()
  })

  it.each([
    ['apagados o sin sesión', 404],
    ['con la sesión cerrada', 401],
  ])('%s no hay nada', async (_, status) => {
    answers.set('GET /api/intercambios/resumen', json({}, status))
    await mount()
    expect(open()).toBeNull()
    expect(document.querySelector('[data-it], [data-it-mark]')).toBeNull()
  })

  it('sin red el botón sigue ahí, y las tarjetas no dicen nada', async () => {
    answers.set('GET /api/intercambios/resumen', json({}, 500))
    await mount()
    expect(open()!.textContent).toBe('Cambiar almas')
    expect(document.querySelector('[data-it-mark]')).toBeNull()
  })

  it('al marcar un alma su aviso se va, sin que se pierda el foco', async () => {
    await mount()
    mark(1)!.focus()
    await act(async () => {
      updateProgress(localStorage, (now) => setSoul(now, 1, true, Date.now()))
    })
    expect(mark(1)).toBeNull()
    expect(document.activeElement).toBe(card(1).querySelector('[data-sl-own]'))
  })

  it('hasta que la lista dice qué almas se tienen, las tarjetas no dicen nada', async () => {
    await mount()
    await act(async () => showSouls(null))
    expect(document.querySelector('[data-it-mark]')).toBeNull()
    await act(async () => showSouls(island.progress))
    expect(mark(1)!.textContent).toBe('La ofrece 1')
  })

  it('las tarjetas que llegan después (la vista por región) dicen lo mismo', async () => {
    const late = [1, 3].map((id) => {
      const copy = document.createElement('li')
      copy.className = 'sl-soul'
      copy.dataset.soul = String(id)
      return copy
    })
    await mount()
    document.querySelector('.sl-win')!.append(...late)
    await act(async () => soulCardsAdded())
    expect(late.map((copy) => copy.querySelector('[data-it-mark]')?.textContent)).toEqual([
      'La ofrece 1',
      'Ofreces 1',
    ])
  })

  it('al irse a otra página, las tarjetas quedan como las mandó el servidor', async () => {
    await mount()
    await act(async () => root.unmount())
    expect(document.querySelector('[data-it], [data-it-mark]')).toBeNull()
    root = createRoot(document.createElement('div'))
  })
})

describe('el panel', () => {
  it('se abre con la gente que encaja; con algo por contestar, en los propios', async () => {
    await mount()
    await press(open()!)
    await says('Encajan contigo')
    expect(panel()!.open).toBe(true)
    await act(async () => root.unmount())

    answers.set('GET /api/intercambios', json({ trades: [tradeCard()], more: false }))
    await mount({ turns: 1 })
    expect(open()!.querySelector('.tb-dot')).not.toBeNull()
    await press(open()!)
    await says('Te toca responder')
  })

  it('«La ofrece 1» lo abre con quién la ofrece', async () => {
    await mount()
    await press(mark(1)!)
    await says('Cráneo de Cristal\u00a0· Nv.\u00a0120\u00a0· Te falta')
    expect(asked).toContain('/api/intercambios/gente?profile=lin&alma=1')
  })

  it('«Ver en grande» lleva a lo mismo y apunta la vuelta a esta lista', async () => {
    await mount()
    await press(mark(1)!)
    await says('Te falta')
    const grow = panel()!.querySelector<HTMLAnchorElement>('a[href^="/intercambios"]')!
    expect(grow.getAttribute('href')).toBe('/intercambios?alma=1')
    grow.addEventListener('click', (event) => event.preventDefault())
    await press(grow)
    const way = JSON.parse(sessionStorage.getItem('ta-web:tablero-intercambios-vuelta')!) as object
    expect(way).toMatchObject({ label: 'Volver a la lista del Ocre', soul: 1, tab: 'people' })
  })

  it('al cambiar de personaje el panel sigue abierto, con lo del otro', async () => {
    const both = [LIN, { ...LIN, id: 'nuca', name: 'Nuca', server: 'Draconiros' }]
    remember({ characters: both })
    await mount()
    await press(open()!)
    await says('En Tal Kasha, el servidor de Lin')
    answers.set('GET /api/intercambios/resumen', json({ ...SUMMARY, fits: 0, offers: {} }))
    await switchTo('nuca', both)
    await says('En Draconiros, el servidor de Nuca')
    expect(panel()!.open).toBe(true)
    await until(() => expect(open()!.textContent).toBe('Cambiar almas'))
  })
})

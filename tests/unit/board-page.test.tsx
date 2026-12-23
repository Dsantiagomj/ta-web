// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { BoardPage } from '@/components/board/BoardPage'
import type { MeProfile } from '@/lib/site/me'

import { boardConversation, boardPost } from './board-fixtures'
import { answers, asked, json, late, LIN, PLACE, press, sent, serve, type } from './board-harness'

// La página del tablero (C1; DESIGN.md, Notice board): todos los anuncios y los propios, con el que se
// elige al lado o, en el móvil, en su lugar. Lo que se ve va en la dirección.

// Next pone al día `useSearchParams` con history.pushState y replaceState; aquí, un evento.
vi.mock('next/navigation', async () => {
  const { useSyncExternalStore } = await import('react')
  const subscribe = (listener: () => void) => {
    window.addEventListener('popstate', listener)
    return () => window.removeEventListener('popstate', listener)
  }
  return {
    useSearchParams: () =>
      new URLSearchParams(useSyncExternalStore(subscribe, () => window.location.search)),
  }
})

const A2 = boardPost({
  id: 'a2',
  target: { kind: 'quest', ref: '1601', name: 'El barbero de Anutropía', level: 200, places: [] },
  author: { id: 'nox', name: 'Nox', breed: 'Xelor', head: null, level: 150 },
  server: 'Draconiros',
  joined: [],
})
const both = json({ posts: [boardPost(), A2], next: null })

let root: Root
let entries: { state: unknown; href: string }[]
const go = (href: string, state: unknown = null) => {
  entries.push({ state, href })
  land()
}
function land() {
  const { state, href } = entries.at(-1)!
  Object.defineProperty(window.history, 'state', { configurable: true, get: () => state })
  window.location.href = new URL(href, 'http://localhost').href
  window.dispatchEvent(new Event('popstate'))
}

async function mount({
  href = '/tablero',
  wide = true,
  premium = false,
  unread = 0,
  profiles = [LIN],
}: {
  href?: string
  wide?: boolean
  premium?: boolean
  unread?: number
  profiles?: MeProfile[]
} = {}) {
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: query.includes('min-width') && wide,
    addEventListener: () => {},
    removeEventListener: () => {},
  }))
  entries = [{ state: null, href }]
  land()
  vi.spyOn(window.history, 'pushState').mockImplementation((state, _, url) =>
    go(String(url), state),
  )
  vi.spyOn(window.history, 'replaceState').mockImplementation((state, _, url) => {
    entries.pop()
    go(String(url), state)
  })
  vi.spyOn(window.history, 'back').mockImplementation(() => {
    entries.pop()
    land()
  })
  const host = document.createElement('div')
  document.body.replaceChildren(host)
  root = createRoot(host)
  await act(async () =>
    root.render(
      <BoardPage premium={premium} unread={unread} profiles={profiles} levels={{ lin: 200 }} />,
    ),
  )
}

const $ = <T extends Element = HTMLElement>(selector: string) => document.querySelector<T>(selector)
const address = () => window.location.pathname + window.location.search
const button = (name: string, within = '.tb-win') =>
  [...document.querySelectorAll<HTMLButtonElement>(`${within} button`)].find((one) =>
    (one.getAttribute('aria-label') ?? one.textContent)!.startsWith(name),
  )!
const select = (label: string) =>
  document.getElementById(
    [...document.querySelectorAll('label')].find((one) => one.textContent === label)!.htmlFor,
  )!
/** Espera a que se cumpla, dejando que se pinte entre un intento y otro. */
const until = (check: () => void) =>
  vi.waitFor(async () => {
    await act(async () => new Promise((resolve) => setTimeout(resolve, 10)))
    check()
  })
const says = (text: string, within = '.tb-page') =>
  until(() => expect($(within)?.textContent).toContain(text))
/** El aviso de abajo, que va fuera de la página. */
const toasts = (text: string) => says(text, '.toast[data-visible]')
const lists = () => asked.filter((url) => /^\/api\/tablero(\?|$)/.test(url))
const query = () => Object.fromEntries(new URL(lists().at(-1)!, 'http://localhost').searchParams)

beforeEach(() => {
  serve()
  answers.set('GET /api/tablero?', both)
  answers.set('GET /api/tablero/a1', json({ post: boardPost(), conversation: null }))
  answers.set('GET /api/tablero/a2', json({ post: A2, conversation: null }))
})
afterEach(async () => {
  await act(async () => root.unmount())
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

describe('la página del tablero', () => {
  it('pide los del servidor del personaje y, si caben los dos, abre el primero sin mover el foco', async () => {
    await mount()
    await says('Caduca en 3 días', '.tb-swap')
    expect(query()).toEqual({ server: 'Tal Kasha' })
    expect(address()).toBe('/tablero?anuncio=a1')
    expect($('[data-post="a1"] [aria-current="true"]')).not.toBeNull()
    expect(document.activeElement).toBe(document.body)
    expect(entries).toHaveLength(1)
  })

  it('en el móvil enseña la lista; al abrir uno, el botón de atrás vuelve a ella con el foco en él', async () => {
    await mount({ wide: false })
    await says('El barbero de Anutropía')
    expect(address()).toBe('/tablero')
    await press(button('El barbero de Anutropía'))
    expect(address()).toBe('/tablero?anuncio=a2')
    expect(entries).toHaveLength(2)
    expect(document.activeElement?.tagName).toBe('H2')
    await press(button('Todos los anuncios'))
    expect(entries).toHaveLength(1)
    expect(document.activeElement).toBe(button('El barbero de Anutropía'))
  })

  it('llegando directo a un anuncio en el móvil, volver enseña la lista en la misma página', async () => {
    await mount({ href: '/tablero?ver=mios&anuncio=a1', wide: false })
    await press(button('Los míos', '.tb-panes__r'))
    expect(address()).toBe('/tablero?ver=mios')
  })

  it('un personaje sin servidor empieza en todos, y cada anuncio dice el suyo', async () => {
    await mount({ profiles: [{ ...LIN, server: null }] })
    await says('Nox, Xelor 150 · Draconiros')
    expect(query()).toEqual({})
  })

  it('filtra por servidor, por lo que buscan y por nombre, al dejar de escribir', async () => {
    await mount()
    await says('Kiwi')
    await type(select('Servidor'), 'Draconiros')
    await type(select('Qué buscan'), 'quest')
    const before = lists().length
    await type(select('Buscar mazmorra, misión o paso'), 'barb')
    await type(select('Buscar mazmorra, misión o paso'), 'barbero')
    await vi.waitFor(() =>
      expect(query()).toEqual({ server: 'Draconiros', kind: 'quest', q: 'barbero' }),
    )
    expect(lists()).toHaveLength(before + 1)
  })

  it.each([
    ['con lo que se pidió', 200],
    ['con un fallo', 500],
  ])('«Ver más» que llega tarde, %s, no pisa la lista filtrada', async (_, status) => {
    answers.set('GET /api/tablero?', json({ posts: [boardPost()], next: 'c1' }))
    await mount()
    await says('Kiwi')
    const next = late({ posts: [boardPost({ id: 'a3' })], next: null }, status)
    answers.set('GET /api/tablero?', next.answer)
    await press(button('Ver más anuncios'))
    expect(query()).toMatchObject({ cursor: 'c1' })
    answers.set('GET /api/tablero?', json({ posts: [A2], next: 'c2' }))
    await type(select('Qué buscan'), 'quest')
    await says('Nox', '.tb-panes__l')
    expect(button('Ver más anuncios')).toBeDefined()
    await next.arrive()
    const list = $('.tb-panes__l')!
    expect(list.querySelectorAll('.tb-ad')).toHaveLength(1)
    expect(list.textContent).toContain('Nox')
    expect(list.querySelector('[role="alert"]')).toBeNull()
    expect(button('Ver más anuncios')).toBeDefined()
  })

  it('sin ninguno con esos filtros, lo dice y los quita', async () => {
    await mount()
    await says('Kiwi')
    answers.set('GET /api/tablero?', json({ posts: [], next: null }))
    await type(select('Qué buscan'), 'step')
    await says('Ningún anuncio con estos filtros en Tal Kasha.')
    // El que estaba al lado tampoco cumple los filtros.
    await says('Elige un anuncio para leerlo y responder.')
    expect(address()).toBe('/tablero')
    answers.set('GET /api/tablero?', both)
    await press(button('Quitar filtros'))
    await says('Kiwi', '.tb-panes__l')
    expect(query()).toEqual({ server: 'Tal Kasha' })
    await until(() => expect(address()).toBe('/tablero?anuncio=a1'))
  })

  it('al filtrar, el de al lado sigue si cumple los filtros; si no, sale el primero que cumple', async () => {
    await mount()
    await says('Caduca en 3 días', '.tb-swap')
    await press(button('El barbero de Anutropía'))
    answers.set('GET /api/tablero?', json({ posts: [boardPost(), A2], next: null }))
    await type(select('Servidor'), '')
    await until(() => expect(query()).toEqual({}))
    expect(address()).toBe('/tablero?anuncio=a2')
    answers.set('GET /api/tablero?', json({ posts: [boardPost()], next: null }))
    select('Qué buscan').focus()
    await type(select('Qué buscan'), 'dungeon')
    await until(() => expect(address()).toBe('/tablero?anuncio=a1'))
    expect(document.activeElement).toBe(select('Qué buscan'))
  })

  it('al pasar a «Los míos» antes de que llegue lo filtrado, no se abre ninguno', async () => {
    await mount()
    await says('Caduca en 3 días', '.tb-swap')
    answers.set('GET /api/tablero?', () => new Promise(() => {}) as never)
    answers.set('GET /api/tablero/mios', json({ posts: [boardPost({ inside: true })] }))
    await type(select('Qué buscan'), 'dungeon')
    await until(() => expect(query()).toMatchObject({ kind: 'dungeon' }))
    await press(button('Los míos'))
    await says('Kiwi', '.tb-panes__l')
    expect(address()).toBe('/tablero?ver=mios')
  })

  it('al filtrar mientras se escribe un anuncio, el formulario sigue ahí', async () => {
    await mount({ premium: true, href: '/tablero?publicar=1' })
    await says('Kiwi')
    answers.set('GET /api/tablero?', json({ posts: [], next: null }))
    await type(select('Qué buscan'), 'step')
    await says('Ningún anuncio con estos filtros en Tal Kasha.')
    expect(address()).toBe('/tablero?publicar=1')
  })

  it('con otros filtros y sin red dice que no cargó, no deja los de antes', async () => {
    await mount()
    await says('Kiwi')
    answers.set('GET /api/tablero?', json({}, 500))
    await type(select('Qué buscan'), 'step')
    await says('No se pudieron cargar los anuncios.', '.tb-panes__l')
  })

  it.each([
    [true, 'Publica el tuyo y te avisamos cuando alguien responda.'],
    [false, 'Vuelve más tarde: los anuncios cambian cada día.'],
  ])('sin nadie, con Premium %s', async (premium, text) => {
    answers.set('GET /api/tablero?', json({ posts: [], next: null }))
    await mount({ premium })
    await says(`Nadie busca gente en Tal Kasha. ${text}`)
    await says('Elige un anuncio para leerlo y responder.')
  })

  it('viniendo de un paso, solo los suyos, hasta que se piden todos', async () => {
    const { target } = boardPost()
    const [here] = target.places
    const places = [
      { ...here!, checklist: 'Silvestre', href: '/checklist-silvestre#paso-9' },
      here!,
    ]
    const post = boardPost({ target: { ...target, places } })
    answers.set('GET /api/tablero?', json({ posts: [post], next: null, place: PLACE }))
    await mount({ href: '/tablero?para=step:paso-a' })
    await says('Solo el paso 9 de Nebuloso: El rey y yo')
    expect(query()).toEqual({ place: 'step:paso-a', server: 'Tal Kasha' })
    // Otros pasos piden lo mismo: la lista nombra este.
    expect($('.tb-panes__l .tb-ad__s')!.textContent).toBe('Mazmorra · Nebuloso, paso 9')
    answers.set('GET /api/tablero?', both)
    await press(button('Ver todos'))
    await says('El barbero de Anutropía')
    expect(address()).toBe('/tablero?anuncio=a1')
    expect($('.tb-para')).toBeNull()
  })

  it('un paso que ya no está en la web enseña todos', async () => {
    answers.set('GET /api/tablero?place', json({}, 404))
    await mount({ href: '/tablero?para=step:ya-no' })
    await says('El barbero de Anutropía')
    expect(query()).toEqual({ server: 'Tal Kasha' })
  })

  it('«Los míos» avisa de lo que no se leyó y, al leerlo, deja de hacerlo', async () => {
    const mine = boardPost({ inside: true, unread: true })
    answers.set('GET /api/tablero/mios', json({ posts: [mine] }))
    answers.set(
      'GET /api/tablero/a1',
      json({
        post: mine,
        conversation: boardConversation({ lastReadAt: '2026-12-23T10:00:00.000Z' }),
      }),
    )
    answers.set('POST /api/tablero/a1/visto', json(null, 204))
    await mount({ wide: false, unread: 1 })
    await says('Kiwi')
    expect($('[aria-label="Con respuestas nuevas"]')).not.toBeNull()
    await press(button('Los míos'))
    expect(address()).toBe('/tablero?ver=mios')
    await says('Te respondieron')
    await press(button('Rey Nidas'))
    await says('Yo puedo hoy desde las 22 h.')
    expect($('h2')!.textContent).toBe('Conversación')
    await until(() => expect($('[aria-label="Con respuestas nuevas"]')).toBeNull())
  })
})

it.each([
  [['Nara'], 'Puedes sumar a Nara'],
  [['Nara', 'Tilo'], 'Puedes sumar a Nara y a Tilo'],
  [['Nara', 'Tilo', 'Rux', 'Dama'], 'Puedes sumar a Nara, a Tilo y a más gente'],
])('«Los míos» dice en la fila quién espera: %s', async (names, text) => {
  const waiting = names.map((name) => ({ ...boardPost().author, id: name, name, asked: false }))
  const mine = boardPost({ mine: true, inside: true, waiting })
  answers.set('GET /api/tablero/mios', json({ posts: [mine] }))
  await mount({ wide: false })
  await press(button('Los míos'))
  await says(text)
  expect($('[data-post="a1"] .tb-ad__w')!.textContent).toBe(text)
})

describe('publicar desde la página', () => {
  it('con Premium se busca para qué, se publica y se abre el anuncio', async () => {
    const [rey] = PLACE.targets
    answers.set('GET /api/tablero/destinos', json({ targets: [rey] }))
    await mount({ premium: true })
    await says('Kiwi')
    await press(button('Publicar anuncio'))
    expect(address()).toBe('/tablero?publicar=1')
    expect(document.activeElement?.textContent).toBe('Nuevo anuncio')
    await type(select('Para qué'), 'rey')
    await says('Mazmorra · Nebuloso, paso 9', '.tb-found')
    expect(asked.at(-1)).toBe('/api/tablero/destinos?q=rey')
    await press($('.tb-found button')!)
    await says('Publicas como Lin')
    const mine = boardPost({ id: 'n1', mine: true, inside: true })
    answers.set('POST /api/tablero', json({ id: 'n1', post: mine, conversation: null }, 201))
    await press(button('Publicar', '.tb-swap'))
    expect(sent[0]).toEqual([
      'POST /api/tablero',
      expect.objectContaining({ kind: 'dungeon', ref: '104', profileId: 'lin', needed: 3 }),
    ])
    expect(address()).toBe('/tablero?anuncio=n1')
    await toasts('Publicado. Te avisamos cuando alguien responda.')
  })

  it('se puede elegir otra cosa, y sin resultados o sin red se dice', async () => {
    answers.set('GET /api/tablero/destinos', json({ targets: [] }))
    await mount({ premium: true, href: '/tablero?publicar=1' })
    await type(select('Para qué'), 'nada')
    await says('No hay nada con ese nombre.')
    answers.set('GET /api/tablero/destinos', json({}, 500))
    await type(select('Para qué'), 'nada de nada')
    await says('No se pudo buscar. Prueba otra vez.')
    answers.set('GET /api/tablero/destinos', json({ targets: PLACE.targets }))
    await type(select('Para qué'), 'rey')
    await until(() => expect($('.tb-found button')).not.toBeNull())
    await press($('.tb-found button')!)
    // Junto a lo elegido, no suelto al final del formulario.
    expect(button('Elegir otra cosa').closest('fieldset')!.textContent).toContain('Rey Nidas')
    await press(button('Elegir otra cosa'))
    expect(select('Para qué').tagName).toBe('INPUT')
  })

  it('viniendo de un paso, las opciones son las suyas', async () => {
    answers.set('GET /api/tablero?', json({ posts: [], next: null, place: PLACE }))
    await mount({ premium: true, href: '/tablero?para=step:paso-a&publicar=1' })
    await says('El barbero de Anutropía', '.tb-form')
    expect(document.querySelectorAll('.tb-form input[type="radio"]')).toHaveLength(2)
  })

  it('una cuenta gratis ve por qué no puede, y vuelve a la lista', async () => {
    await mount()
    await says('Kiwi')
    await press(button('Publicar anuncio'))
    await says('Publicar anuncios es de Premium')
    await press(button('Ver quién busca gente'))
    expect(address()).toBe('/tablero')
    expect(document.activeElement).toBe(button('Publicar anuncio'))
  })
})

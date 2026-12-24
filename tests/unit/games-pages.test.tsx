// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import type { Ladder } from '@/lib/games/protocol'
import { SESSION_HINT_COOKIE } from '@/lib/site/session-hint'

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

const EMPTY: Ladder = { month: '2026-12', games: { mapa: [], monstruo: [] }, me: null }
const ME = { character: true, today: { mapa: null, monstruo: null } }

let root: Root
let host: HTMLElement
let asked: string[]

beforeEach(() => {
  // La clasificación se pide una vez por página: cada prueba es una página nueva.
  vi.resetModules()
  asked = []
  host = document.body.appendChild(document.createElement('div'))
})
afterEach(() => {
  act(() => root.unmount())
  host.remove()
  document.cookie = `${SESSION_HINT_COOKIE}=; Max-Age=0; Path=/`
  vi.unstubAllGlobals()
})

/** Pinta /juegos con lo que contesta cada dirección: una clasificación o el estado de un error. */
async function show(answers: Record<string, Ladder | number>) {
  vi.stubGlobal('fetch', async (url: string) => {
    asked.push(url)
    const answer = answers[url]!
    return typeof answer === 'number'
      ? new Response(null, { status: answer })
      : Response.json(answer)
  })
  const { GamesPage } = await import('@/components/games/GamesPage')
  root = createRoot(host)
  await act(async () => root.render(<GamesPage />))
  await act(async () => {})
}
const PUBLIC = '/api/juegos/clasificacion'
const MEMBER = `${PUBLIC}/miembro`
const signedIn = () => {
  document.cookie = `${SESSION_HINT_COOKIE}=1; Path=/`
}
const text = (el: Element | null | undefined) => el?.textContent?.replaceAll('\u00a0', ' ')
const card = (at: number) => host.querySelectorAll('.jg-card')[at]!
const links = (at: number) =>
  [...card(at).querySelectorAll('a')].map((link) => [link.textContent, link.getAttribute('href')])
const ranking = () => host.querySelector('.jg-ranking')!

describe('la entrada de los juegos', () => {
  it('sin cuenta ofrece el reto y la partida libre, y lee la clasificación de todos', async () => {
    await show({ [PUBLIC]: EMPTY })
    expect(asked).toEqual([PUBLIC])
    expect(links(0)).toEqual([
      ['Jugar el reto de hoy', '/juegos/mapa?modo=reto'],
      ['Partida libre', '/juegos/mapa?modo=libre'],
    ])
    expect(links(1)).toHaveLength(2)
    expect(text(ranking())).toContain('Nadie ha sumado puntos todavía en diciembre.')
    expect(ranking().querySelector('a')?.getAttribute('href')).toBe('/entrar?next=%2Fjuegos')
  })

  it('con el reto jugado dice sus puntos, y a medias deja seguirlo', async () => {
    signedIn()
    const today = { mapa: { round: 5, points: 3341 }, monstruo: { round: 2, points: 900 } }
    await show({ [MEMBER]: { ...EMPTY, me: { character: true, today } } })
    expect(asked).toEqual([MEMBER])
    expect(links(0)).toEqual([['Partida libre', '/juegos/mapa?modo=libre']])
    expect(text(card(0).querySelector('.jg-note'))).toBe(
      'Reto de hoy: 3 341 puntos. Mañana hay otro.',
    )
    expect(links(1)[0]).toEqual(['Seguir con el reto de hoy', '/juegos/monstruo?modo=reto'])
  })

  it('con las cuentas apagadas no hay reto ni clasificación, y la partida libre sigue', async () => {
    await show({ [PUBLIC]: 404 })
    expect(links(0)).toEqual([['Partida libre', '/juegos/mapa?modo=libre']])
    expect(links(1)).toEqual([['Partida libre', '/juegos/monstruo?modo=libre']])
    expect(host.querySelector('.jg-ranking')).toBeNull()
  })

  it('con la sesión cerrada lee la de todos', async () => {
    signedIn()
    await show({ [MEMBER]: 401, [PUBLIC]: EMPTY })
    expect(asked).toEqual([MEMBER, PUBLIC])
    expect(links(0)).toHaveLength(2)
  })
})

describe('la clasificación', () => {
  it('dice el puesto, el personaje, los puntos y cuál es el suyo', async () => {
    signedIn()
    const row = { server: 'Tal Kasha', head: null, days: 1 }
    const mapa = [
      { ...row, place: 1, name: 'Lin', points: 4000, days: 2 },
      { ...row, place: 14, name: 'Kiwi', points: 900, server: null, mine: true as const },
    ]
    await show({ [MEMBER]: { ...EMPTY, games: { mapa, monstruo: [] }, me: ME } })
    const lines = [...ranking().querySelectorAll('li')]
    expect(lines.map(text)).toEqual([
      '1.ºLLinTal Kasha · 2 retos4 000 puntos',
      '14.ºKKiwi (tú)1 reto900 puntos',
    ])
    expect(ranking().querySelector('.jg-note a')).toBeNull()
  })

  it('sin personaje invita a crearlo', async () => {
    signedIn()
    await show({ [MEMBER]: { ...EMPTY, me: { ...ME, character: false } } })
    expect(ranking().querySelector('a')?.getAttribute('href')).toBe(
      '/cuenta/bienvenida?next=%2Fjuegos',
    )
  })

  it('si falla lo dice y deja pedirla otra vez, y se puede jugar igual', async () => {
    const answers: Record<string, Ladder | number> = { [PUBLIC]: 500 }
    await show(answers)
    expect(text(ranking())).toContain('No se pudo cargar la clasificación.')
    expect(links(0)).toHaveLength(2)
    answers[PUBLIC] = EMPTY
    await act(async () => ranking().querySelector('button')!.click())
    await act(async () => {})
    expect(text(ranking())).toContain('El primer puesto está libre.')
  })
})

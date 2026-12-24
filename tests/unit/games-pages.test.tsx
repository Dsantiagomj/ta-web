// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { GamesPage } from '@/components/games/GamesPage'
import { gameStrings } from '@/components/games/strings'
import { gameDay } from '@/lib/games/day'
import { emptyRecord, RECORD_COOKIE, recordText, type GameRecord } from '@/lib/games/record'
import type { Me } from '@/lib/site/me'

const me = vi.hoisted(() => ({ now: null as unknown }))
vi.mock('@/lib/site/me', () => ({
  getMe: async () => me.now as Me | null,
  subscribe: () => () => {},
}))

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

let root: Root
let host: HTMLElement

beforeEach(() => {
  me.now = null
  document.cookie = `${RECORD_COOKIE}=; Max-Age=0; Path=/`
  host = document.body.appendChild(document.createElement('div'))
  root = createRoot(host)
})
afterEach(() => {
  act(() => root.unmount())
  host.remove()
})

const played = (change: Partial<GameRecord>) => {
  const record = { ...emptyRecord(gameDay(new Date())), ...change }
  document.cookie = `${RECORD_COOKIE}=${recordText(record)}.firma; Path=/`
}
const show = async () => act(async () => root.render(<GamesPage />))
const card = (at: number) => host.querySelectorAll('.jg-card')[at]!
const links = (at: number) =>
  [...card(at).querySelectorAll('a')].map((link) => [link.textContent, link.getAttribute('href')])

describe('la entrada de los juegos', () => {
  it('quien llega por primera vez tiene el reto y las cinco partidas de cada juego', async () => {
    await show()
    expect(links(0)).toEqual([
      ['Jugar el reto de hoy', '/juegos/mapa?modo=reto'],
      ['Partida libre', '/juegos/mapa?modo=libre'],
    ])
    expect(card(0).textContent).toContain('Te quedan 5 de 5 partidas libres hoy.')
    expect(card(1).textContent).toContain('Te quedan 5 de 5 partidas libres hoy.')
  })

  it('con el reto jugado dice sus puntos y ya no lo ofrece', async () => {
    played({ daily: { mapa: 3341, monstruo: null }, used: { mapa: 4, monstruo: 5 } })
    await show()
    expect(links(0)).toEqual([['Partida libre', '/juegos/mapa?modo=libre']])
    expect(card(0).querySelector('.jg-note')?.textContent?.replaceAll('\u00a0', ' ')).toBe(
      'Reto de hoy: 3 341 puntos. Mañana hay otro. Te queda 1 de 5 partidas libres hoy.',
    )
    expect(card(1).textContent).toContain(gameStrings.none)
  })

  it('con Premium no cuenta partidas', async () => {
    me.now = { signedIn: true, premium: true }
    played({ used: { mapa: 9, monstruo: 0 } })
    await show()
    expect(card(0).textContent).toContain(gameStrings.unlimited)
    expect(card(0).textContent).not.toContain('partidas libres hoy')
  })

  it('lo de ayer no cuenta hoy', async () => {
    document.cookie = `${RECORD_COOKIE}=2020-01-01.5.5.900.900.900.900.firma; Path=/`
    await show()
    expect(card(0).textContent).toContain('Te quedan 5 de 5')
    expect(links(0)).toHaveLength(2)
  })
})

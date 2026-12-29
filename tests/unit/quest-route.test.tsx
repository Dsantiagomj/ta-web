// @vitest-environment happy-dom
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'

import { QuestRoute } from '@/components/game/QuestRoute'
import type { RouteStop } from '@/lib/guides/route'
import { routeView } from '@/lib/guides/route-view'

// «La ruta de la misión» (DESIGN.md, Quest route): lo que llega en el HTML, sin JavaScript.

const image = { src: '/surivitna.webp', width: 1000, height: 1000 }
const scene = { src: '/caminos.webp', width: 800, height: 400 }
const ROUTE: RouteStop[] = [
  { step: 0, x: 4, y: -19, world: 1, place: 'Ciudad de Astrub' },
  { step: 1, x: 20, y: -27, world: 1, place: 'Pueblo de Pandala', npc: 'Surivitna', image },
  { step: 3, x: 2, y: 7, world: 15, place: 'Caminos del Ayer', scene },
]
const page = (media = 'https://media.prueba') => {
  document.body.innerHTML = renderToStaticMarkup(
    <QuestRoute route={routeView(ROUTE)!} media={media}>
      <p>Los pasos</p>
    </QuestRoute>,
  )
  return document.body
}

describe('QuestRoute', () => {
  it('va detrás de los pasos, con nombre, y no los envuelve en nada que los cambie', () => {
    const body = page()
    expect(body.querySelector('.quest__read')?.innerHTML).toBe('<p>Los pasos</p>')
    const panel = body.querySelector('.quest__read + aside')
    expect(panel?.getAttribute('aria-label')).toBe('La ruta de la misión')
  })

  it('cada parada dice quién o qué te espera y su posición, que se copia', () => {
    const stops = [...page().querySelectorAll('.qroute__stop')]
    expect(stops.map((stop) => stop.querySelector('.qroute__who')?.textContent)).toEqual([
      'Ciudad de Astrub[4,-19]',
      'SurivitnaPueblo de Pandala[20,-27]',
      'Caminos del Ayer[2,7]',
    ])
    expect(stops[1]!.querySelector('[data-copy]')?.getAttribute('data-copy')).toBe('/travel 20,-27')
    expect(stops[1]!.querySelector('.qroute__npc img')?.getAttribute('src')).toBe(image.src)
    expect(stops[2]!.querySelector('.qroute__scene img')?.getAttribute('src')).toBe(scene.src)
  })

  it('cada mundo tiene su mapa entero, con nombre para quien no lo ve', () => {
    const maps = [...page().querySelectorAll('.qroute__map')]
    expect(maps.map((map) => map.getAttribute('aria-label'))).toEqual([
      'Mapa del Mundo de los Doce con las paradas de la misión',
      'Mapa de Xelorium con las paradas de la misión',
    ])
    expect(maps[1]!.hasAttribute('data-fill')).toBe(true)
  })

  it('las teselas se piden solo cuando se ven, y ninguna sin dominio de archivos', () => {
    const tiles = [...page().querySelectorAll('.qroute__tile')]
    expect(tiles.length).toBeGreaterThan(0)
    for (const tile of tiles) {
      expect(tile.getAttribute('loading')).toBe('lazy')
      expect(tile.getAttribute('src')).toMatch(/^https:\/\/media\.prueba\/mundos\//)
    }
    expect(page('').querySelectorAll('.qroute__tile')).toHaveLength(0)
  })

  it('«Ver toda la ruta» es una casilla dentro del marco, que siempre está a la vista', () => {
    const body = page()
    const toggle = body.querySelector<HTMLInputElement>('.qroute__frame > input[type="checkbox"]')!
    const label = body.querySelector<HTMLLabelElement>('.qroute__switch')!
    expect(label.htmlFor).toBe(toggle.id)
    expect(label.textContent).toBe('Ver toda la rutaSeguir mi paso')
  })

  it('con varios sitios en un paso, solo el mapa: sin cámara, paradas ni «Ver toda la ruta»', () => {
    const sites = [ROUTE[0]!, { ...ROUTE[1]!, step: 0 }]
    document.body.innerHTML = renderToStaticMarkup(
      <QuestRoute route={routeView(sites)!} media="https://media.prueba">
        <p>Los pasos</p>
      </QuestRoute>,
    )
    const panel = document.querySelector('.qroute')!
    expect(panel.getAttribute('aria-label')).toBe('Los sitios de la misión')
    expect(panel.hasAttribute('data-still')).toBe(true)
    expect(panel.querySelector('.qroute__map')?.getAttribute('aria-label')).toBe(
      'Mapa del Mundo de los Doce con los sitios de la misión',
    )
    expect(panel.querySelectorAll('.qroute__dot')).toHaveLength(2)
    expect(
      panel.querySelector('input, label, svg, .qroute__cam, .qroute__stop, .qroute__you'),
    ).toBeNull()
  })
})

import { describe, expect, it } from 'vitest'

import { boardHref, viewOf } from '@/components/board/board-url'

// La dirección de la página del tablero (C1): qué anuncios, cuál está abierto y si se publica.

const view = (query: string) => viewOf(new URLSearchParams(query))

describe('la dirección del tablero', () => {
  it('sin nada, todos los anuncios', () => {
    expect(view('')).toEqual({ mine: false, para: '', post: '', form: false })
    expect(boardHref({})).toBe('/tablero')
  })

  it.each([
    '/tablero?para=step%3Ael-rey-y-yo&anuncio=3f2b6c1e-0b1d-4c55-9a5e-8f0b7a1c2d3e',
    '/tablero?para=guide%3Ael-barbero&publicar=1',
    '/tablero?ver=mios&anuncio=a1',
    '/tablero?publicar=1',
  ])('%s vuelve a lo mismo', (href) => {
    expect(boardHref(view(href.split('?')[1]!))).toBe(href)
  })

  it('«Los míos» no son de ningún sitio, y publicar no deja un anuncio abierto', () => {
    expect(view('ver=mios&para=step:a')).toMatchObject({ mine: true, para: '' })
    expect(view('publicar=1&anuncio=a1')).toMatchObject({ form: true, post: '' })
  })

  it.each(['../../cuenta', 'a/b', 'a?b', '%2e%2e', 'a'.repeat(65)])(
    'un anuncio «%s» no llega a ninguna petición',
    (id) => {
      expect(view(String(new URLSearchParams({ anuncio: id }))).post).toBe('')
    },
  )

  it('un sitio que no lo es no filtra nada', () => {
    expect(view('para=dungeon:104').para).toBe('')
    expect(view('para=paso').para).toBe('')
  })
})

import { existsSync, readdirSync } from 'node:fs'

import { expect, it } from 'vitest'

import { characterFigure } from '@/lib/site/character-head'

it('cada cabeza del juego tiene su figura de cuerpo entero, salvo la clase que aún no se dibuja', () => {
  const missing = readdirSync('public/img/game/cabezas').filter((file) => {
    const figure = characterFigure(`/img/game/cabezas/${file}`)
    return !figure || !existsSync(`public${figure}`)
  })
  expect(missing).toEqual(['beliade-hombre.webp', 'beliade-mujer.webp'])
})

it('sin clase, o con una imagen subida, no hay figura', () => {
  expect(characterFigure(null)).toBeNull()
  expect(characterFigure('/api/avatar/ocra-mujer.webp')).toBeNull()
})

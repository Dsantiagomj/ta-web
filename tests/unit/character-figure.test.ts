import { existsSync, readdirSync } from 'node:fs'

import { expect, it } from 'vitest'

import { characterFigure } from '@/lib/site/character-head'

it('cada cabeza del juego tiene su figura de cuerpo entero', () => {
  const heads = readdirSync('public/img/game/cabezas')
  const missing = heads.filter((file) => {
    const figure = characterFigure(`/img/game/cabezas/${file}`)
    return !figure || !existsSync(`public${figure}`)
  })
  expect(heads).toContain('beliade-mujer.webp')
  expect(missing).toEqual([])
})

it('sin clase, o con una imagen subida, no hay figura', () => {
  expect(characterFigure(null)).toBeNull()
  expect(characterFigure('/api/avatar/ocra-mujer.webp')).toBeNull()
})

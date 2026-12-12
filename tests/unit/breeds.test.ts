import { readdirSync } from 'node:fs'
import { join } from 'node:path'

import { describe, expect, it } from 'vitest'

import { BREEDS, breedById, breedImage, isBreedId, isGender } from '@/lib/members/breeds'
import { SERVERS, isServer } from '@/lib/members/servers'

// Las clases de DofusDB que el miembro puede escoger para su personaje: una por cada par de
// cabezas (hombre y mujer) de public/img/game/cabezas, con el id de DofusDB y el nombre en
// español.
describe('BREEDS', () => {
  it('cubre exactamente las cabezas de public/img/game/cabezas, sin repetir id ni slug', () => {
    const files = readdirSync(join(process.cwd(), 'public/img/game/cabezas'))
      .filter((file) => file.endsWith('.webp'))
      .sort()
    const expected = BREEDS.flatMap((b) => [`${b.slug}-hombre.webp`, `${b.slug}-mujer.webp`]).sort()
    expect(files).toEqual(expected)
    expect(new Set(BREEDS.map((b) => b.id)).size).toBe(BREEDS.length)
    expect(new Set(BREEDS.map((b) => b.slug)).size).toBe(BREEDS.length)
    expect(BREEDS).toHaveLength(20)
  })

  it('incluye a Belíade (21)', () => {
    expect(breedById(21)).toMatchObject({ slug: 'beliade', name: 'Belíade' })
  })

  it('breedImage da la cabeza del sexo; sin sexo, la de hombre', () => {
    const sram = breedById(4)!
    expect(breedImage(sram, 'f')).toBe('/img/game/cabezas/sram-mujer.webp')
    expect(breedImage(sram, 'm')).toBe('/img/game/cabezas/sram-hombre.webp')
    expect(breedImage(sram, null)).toBe('/img/game/cabezas/sram-hombre.webp')
    expect(breedImage(sram)).toBe('/img/game/cabezas/sram-hombre.webp')
  })

  it('isGender solo acepta m y f', () => {
    expect(isGender('m')).toBe(true)
    expect(isGender('f')).toBe(true)
    for (const bad of ['M', 'x', '', null, undefined, 1]) expect(isGender(bad)).toBe(false)
  })

  it('usa los ids de DofusDB y sus nombres en español', () => {
    expect(breedById(1)).toMatchObject({ slug: 'feca', name: 'Feca' })
    expect(breedById(6)).toMatchObject({ slug: 'zurcarak', name: 'Zurcarák' })
    expect(breedById(11)).toMatchObject({ slug: 'sacrogrito', name: 'Sacrógrito' })
    expect(breedById(20)).toMatchObject({ slug: 'forjalanza', name: 'Forjalanza' })
  })

  it('isBreedId solo acepta enteros conocidos', () => {
    expect(isBreedId(4)).toBe(true)
    expect(isBreedId(19)).toBe(false)
    expect(isBreedId(0)).toBe(false)
    expect(isBreedId(4.5)).toBe(false)
    expect(isBreedId('4')).toBe(false)
    expect(isBreedId(null)).toBe(false)
  })
})

describe('SERVERS', () => {
  it('son los servidores que un jugador puede escoger hoy', () => {
    expect(SERVERS).toEqual([
      'Brial',
      'Dakal',
      'Draconiros',
      'Hell Mina',
      'Imagiro',
      'Kourial',
      'Mikhal',
      'Orukam',
      'Rafal',
      'Salar',
      'Sombra',
      'Tal Kasha',
      'Tylezia',
    ])
  })

  it('isServer solo acepta el nombre exacto', () => {
    expect(isServer('Hell Mina')).toBe(true)
    for (const bad of ['hell mina', 'Hell Mina ', 'Otro', '', null, 3]) {
      expect(isServer(bad)).toBe(false)
    }
  })
})

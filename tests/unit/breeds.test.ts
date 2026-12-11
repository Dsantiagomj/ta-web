import { readdirSync } from 'node:fs'
import { join } from 'node:path'

import { describe, expect, it } from 'vitest'

import { BREEDS, breedById, isBreedId } from '@/lib/members/breeds'

// Las clases de DofusDB que el miembro puede escoger como avatar: una por cada cabeza de
// public/img/game/clases, con el id de DofusDB y el nombre en español.
describe('BREEDS', () => {
  it('cubre exactamente las imágenes de public/img/game/clases, sin repetir id ni slug', () => {
    const files = readdirSync(join(process.cwd(), 'public/img/game/clases'))
      .filter((file) => file.endsWith('.webp'))
      .map((file) => file.replace(/\.webp$/, ''))
      .sort()
    expect(BREEDS.map((b) => b.slug).sort()).toEqual(files)
    expect(new Set(BREEDS.map((b) => b.id)).size).toBe(BREEDS.length)
    expect(new Set(BREEDS.map((b) => b.slug)).size).toBe(BREEDS.length)
    expect(BREEDS).toHaveLength(19)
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

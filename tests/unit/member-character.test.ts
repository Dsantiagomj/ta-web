import { describe, expect, it } from 'vitest'

import { hasCharacter, welcomeHref } from '@/lib/members/client/character'

// S3. Un miembro sin personaje (o con el provisional sin clase) pasa por /cuenta/bienvenida.
describe('hasCharacter', () => {
  it('solo cuenta un personaje con clase', () => {
    expect(hasCharacter([])).toBe(false)
    expect(hasCharacter([{ breedId: null }])).toBe(false)
    expect(hasCharacter([{ breedId: 4 }])).toBe(true)
    expect(hasCharacter([{ breedId: null }, { breedId: 21 }])).toBe(true)
  })
})

describe('welcomeHref', () => {
  it('lleva el destino validado; uno de otro sitio cae en /cuenta', () => {
    expect(welcomeHref('/guias/x?y=1')).toBe('/cuenta/bienvenida?next=%2Fguias%2Fx%3Fy%3D1')
    expect(welcomeHref('//otro.example')).toBe('/cuenta/bienvenida?next=%2Fcuenta')
    expect(welcomeHref(undefined)).toBe('/cuenta/bienvenida?next=%2Fcuenta')
  })
})

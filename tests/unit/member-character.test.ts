import { describe, expect, it } from 'vitest'

import {
  afterFirstCharacter,
  hasCharacter,
  importHref,
  importOfferHref,
  signupMethod,
  welcomeHref,
} from '@/lib/members/client/character'
import { safeNextPath } from '@/lib/members/client/next-path'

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

describe('welcomeHref con alta (ANA-1)', () => {
  it('una cuenta nueva con Google o Discord lleva `alta` para contar el registro', () => {
    expect(welcomeHref('/premium', 'google')).toBe('/cuenta/bienvenida?next=%2Fpremium&alta=google')
    expect(welcomeHref('/premium', 'discord')).toBe(
      '/cuenta/bienvenida?next=%2Fpremium&alta=discord',
    )
  })
})

describe('importar desde Dofus', () => {
  it('lleva al importador con el personaje elegido y adónde seguir', () => {
    expect(importHref('p1')).toBe('/cuenta/importar?personaje=p1')
    expect(importHref('p1', '/guias?x=1')).toBe(
      '/cuenta/importar?personaje=p1&next=%2Fguias%3Fx%3D1',
    )
  })

  it('sin personaje elegido, solo lleva adónde seguir', () => {
    expect(importHref()).toBe('/cuenta/importar')
    expect(importHref(undefined, '/guias')).toBe('/cuenta/importar?next=%2Fguias')
  })

  it('la oferta y el importador sirven para volver tras entrar', () => {
    for (const href of [importHref('p1', '/guias?x=1'), importOfferHref('p1', '/guias?x=1')])
      expect(safeNextPath(href)).toBe(href)
  })

  it('con Premium, el primer personaje pasa por la oferta', () => {
    expect(afterFirstCharacter('p1', '/guias', true)).toBe(
      '/cuenta/bienvenida?importar=p1&next=%2Fguias',
    )
  })

  it('sin Premium, o si ya iba a importar, sigue a su destino', () => {
    expect(afterFirstCharacter('p1', '/guias', false)).toBe('/guias')
    expect(afterFirstCharacter('p1', '/cuenta/importar', true)).toBe('/cuenta/importar')
  })
})

describe('signupMethod', () => {
  it('solo acepta google o discord; cualquier otra cosa es nada', () => {
    expect(signupMethod('google')).toBe('google')
    expect(signupMethod(['discord', 'google'])).toBe('discord')
    expect(signupMethod('email')).toBeNull()
    expect(signupMethod('ana@ejemplo.com')).toBeNull()
    expect(signupMethod(undefined)).toBeNull()
  })
})

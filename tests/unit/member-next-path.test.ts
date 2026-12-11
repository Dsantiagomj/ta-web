import { describe, expect, it } from 'vitest'

import { entrarHref, safeNextPath } from '@/lib/members/client/next-path'

describe('safeNextPath', () => {
  it('deja pasar rutas relativas del sitio, con su consulta y ancla', () => {
    expect(safeNextPath('/cuenta')).toBe('/cuenta')
    expect(safeNextPath('/cuenta/personaje?x=1#a')).toBe('/cuenta/personaje?x=1#a')
  })

  it.each([
    undefined,
    null,
    '',
    'cuenta',
    '//evil.example',
    '/\\evil.example',
    '\\\\evil.example',
    'https://evil.example',
    'javascript:alert(1)',
    '/%2F/evil.example',
    '/a\nb',
    '/a\tb',
    '/ //evil.example',
    '/%0A/evil.example',
    '/%09/evil.example',
    '/%0d%0a/evil.example',
    '/a%7Fb',
  ])('rechaza %j y vuelve al destino por defecto', (value) => {
    expect(safeNextPath(value as string | null | undefined)).toBe('/cuenta')
  })

  it('acepta rutas con letras fuera de ASCII y con porcentajes que no esconden otro origen', () => {
    expect(safeNextPath('/cuenta/ñandú')).toBe('/cuenta/ñandú')
    expect(safeNextPath('/cuenta?q=a%20b')).toBe('/cuenta?q=a%20b')
  })

  it('usa el destino de reserva que se le da', () => {
    expect(safeNextPath('//evil.example', '/')).toBe('/')
  })

  it('no sale de /entrar: un next que apunta a /entrar vuelve a la reserva', () => {
    expect(safeNextPath('/entrar?next=/cuenta')).toBe('/cuenta')
  })
})

describe('entrarHref', () => {
  it('codifica el destino', () => {
    expect(entrarHref('/cuenta/personaje?a=1')).toBe('/entrar?next=%2Fcuenta%2Fpersonaje%3Fa%3D1')
  })

  it('sin destino válido manda a /entrar a secas', () => {
    expect(entrarHref('//evil.example')).toBe('/entrar')
  })
})

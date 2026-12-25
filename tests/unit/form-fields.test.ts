import { describe, expect, it } from 'vitest'

import { formFieldsRedirect } from '@/lib/site/form-fields'

const SITE = 'https://www.torrentearcano.com'
const go = (method: string, address: string, action = false) => {
  const { pathname, search } = new URL(address, SITE)
  const target = formFieldsRedirect({ method, pathname, search, action }, SITE)
  return target && [target.status, target.to.href.replace(SITE, '')]
}

describe('las direcciones con campos de un formulario', () => {
  it.each([
    ['/entrar?email=a%40b.test&password=x', '/entrar'],
    ['/entrar?next=%2Ftablero%3Fver%3Dmios&password=x', '/entrar?next=%2Ftablero%3Fver%3Dmios'],
    ['/entrar/registro?email=a&password=x&acceptTerms=on', '/entrar/registro'],
    ['/entrar/nueva-clave?token=t&password=x&password2=x', '/entrar/nueva-clave?token=t'],
    ['/grupo/abc?profile=p1', '/grupo/abc'],
    ['/entrar?password=', '/entrar'],
    ['/entrar?password=x&password=y', '/entrar'],
    ['/dofus-esmeralda?password=x&utm_source=a', '/dofus-esmeralda?utm_source=a'],
  ])('%s pasa a %s', (from, to) => {
    expect(go('GET', from)).toEqual([307, to])
    expect(go('HEAD', from)).toEqual([307, to])
  })

  it.each([
    '/entrar',
    '/entrar?next=%2Fcuenta&error=x',
    '/entrar/nueva-clave?token=t',
    '/?email=a',
  ])('%s se queda como está', (address) => {
    expect(go('GET', address)).toBeNull()
  })
})

describe('un POST a una página', () => {
  it('de la cuenta vuelve a ella, sin perder lo que lee', () => {
    expect(go('POST', '/entrar?next=%2Ftablero')).toEqual([303, '/entrar?next=%2Ftablero'])
    expect(go('POST', '/cuenta/perfil')).toEqual([303, '/cuenta/perfil'])
    expect(go('POST', '/entrar?password=x')).toEqual([303, '/entrar'])
  })

  it('una acción de servidor sigue a su página, y las demás páginas no cambian', () => {
    expect(go('POST', '/cuenta', true)).toBeNull()
    expect(go('POST', '/tablero')).toBeNull()
    expect(go('POST', '/entrarse')).toBeNull()
  })
})

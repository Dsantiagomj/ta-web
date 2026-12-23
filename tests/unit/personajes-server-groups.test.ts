import { describe, expect, it } from 'vitest'

import { serverGroups } from '@/components/members/personaje/server-groups'

// Los personajes de /cuenta/personaje, por servidor: primero el del activo, los demás por orden
// alfabético en español y al final los que no tienen. Dentro, el orden de la cuenta.

const mk = (id: string, server: string | null) => ({ id, server })
const shape = (groups: ReturnType<typeof serverGroups<ReturnType<typeof mk>>>) =>
  groups.map(({ server, list }) => [server, list.map((c) => c.id).join('')])

describe('serverGroups', () => {
  it('el servidor del activo va primero y los demás por orden alfabético', () => {
    const all = [mk('a', 'Salar'), mk('b', 'Tal Kasha'), mk('c', 'Dakal'), mk('d', 'Brial')]
    expect(shape(serverGroups(all, 'b'))).toEqual([
      ['Tal Kasha', 'b'],
      ['Brial', 'd'],
      ['Dakal', 'c'],
      ['Salar', 'a'],
    ])
  })

  it('el orden alfabético es el del español: las tildes no mandan al final', () => {
    const all = [mk('a', 'Zeta'), mk('b', 'Ébano'), mk('c', 'Dakal'), mk('d', 'Faro')]
    expect(serverGroups(all, 'a').map((g) => g.server)).toEqual(['Zeta', 'Dakal', 'Ébano', 'Faro'])
  })

  it('dentro de cada servidor se queda el orden de la cuenta, también para el activo', () => {
    const all = [mk('a', 'Dakal'), mk('b', 'Salar'), mk('c', 'Dakal'), mk('d', 'Salar')]
    expect(shape(serverGroups(all, 'd'))).toEqual([
      ['Salar', 'bd'],
      ['Dakal', 'ac'],
    ])
  })

  it('los que no tienen servidor van al final, aunque el activo sea uno de ellos', () => {
    const all = [mk('a', null), mk('b', 'Salar'), mk('c', 'Dakal')]
    expect(shape(serverGroups(all, 'a'))).toEqual([
      ['Dakal', 'c'],
      ['Salar', 'b'],
      [null, 'a'],
    ])
  })

  it('un activo que no está en la lista no adelanta ningún servidor', () => {
    expect(shape(serverGroups([mk('a', 'Salar'), mk('b', 'Dakal')], 'z'))).toEqual([
      ['Dakal', 'b'],
      ['Salar', 'a'],
    ])
  })

  it('con todos en el mismo servidor sale un solo grupo, y sin personajes ninguno', () => {
    expect(shape(serverGroups([mk('a', 'Salar'), mk('b', 'Salar')], 'b'))).toEqual([
      ['Salar', 'ab'],
    ])
    expect(serverGroups([], null)).toEqual([])
  })
})

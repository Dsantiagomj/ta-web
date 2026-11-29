import { describe, expect, it } from 'vitest'

import { zoneForHash } from '@/lib/achievements/metalogros-anchor'

// El ancla de /metalogros que abre un panel (MetalogrosIsland). Los enlaces viejos llevan el
// ancla de Squarespace, sin «ñ» (#montaa-de-los-koalaks): abren el mismo panel y la URL pasa
// al ancla de ahora.

const zones = new Map([
  ['astrub', 'astrub'],
  ['montana-de-los-koalaks', 'montana-de-los-koalaks'],
  ['montaa-de-los-koalaks', 'montana-de-los-koalaks'],
])

describe('zoneForHash', () => {
  it('el ancla de una zona la abre sin reescribir nada', () => {
    expect(zoneForHash('#astrub', zones)).toEqual({ anchor: 'astrub', rewrite: false })
  })

  it('el ancla vieja abre su zona y pide reescribir la URL', () => {
    expect(zoneForHash('#montaa-de-los-koalaks', zones)).toEqual({
      anchor: 'montana-de-los-koalaks',
      rewrite: true,
    })
  })

  it('acepta el ancla codificada en la URL', () => {
    expect(zoneForHash('#monta%C3%B1a', new Map([['montaña', 'montana']]))).toEqual({
      anchor: 'montana',
      rewrite: true,
    })
  })

  it('sin ancla o con una que no es de ninguna zona, nada', () => {
    expect(zoneForHash('', zones)).toBeNull()
    expect(zoneForHash('#', zones)).toBeNull()
    expect(zoneForHash('#sufokia', zones)).toBeNull()
  })

  it('un ancla mal codificada no rompe la página', () => {
    expect(zoneForHash('#%E0%A4%A', zones)).toBeNull()
  })
})

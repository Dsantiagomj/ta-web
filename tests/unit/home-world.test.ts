import { describe, expect, it } from 'vitest'

import { WELL_READ } from '@/components/home/well-read'
import { OWN_MAPS, WORLD_VIEWS } from '@/components/home/world/views'
import { WORLD_ZONES } from '@/components/home/world/zones'
import type { IndexView, IndexZone } from '@/lib/achievements/metalogros'
import { wellReadGuides, worldZones } from '@/lib/achievements/world'

const zone = (anchor: string, name: string, more: Partial<IndexZone> = {}) =>
  ({ anchor, name, off: false, ...more }) as IndexZone
const view = (...zones: IndexZone[]) => ({ sections: [{ zones }] }) as unknown as IndexView

describe('las zonas del mapa de la portada', () => {
  const art = { src: '/media/meriana.webp', width: 358, height: 720 }
  const picks = [
    { anchor: 'astrub', guides: ['aqui-huele-a-gas', 'ya-no-existe'] },
    { anchor: 'sidimote', guides: ['encender-la-mecha'] },
  ]

  it('en el orden de la portada, con el nombre y el personaje de su metalogro', () => {
    const zones = worldZones(
      picks,
      view(zone('sidimote', 'Sidimote'), zone('astrub', 'Astrub', { art })),
      [
        ['Encender la mecha', 'encender-la-mecha', null, 60],
        ['Aquí huele a gas', 'aqui-huele-a-gas', null, 20],
        ['Otra', 'otra', null, null],
      ],
    )
    expect(zones).toEqual([
      {
        anchor: 'astrub',
        name: 'Astrub',
        art,
        guides: [{ title: 'Aquí huele a gas', slug: 'aqui-huele-a-gas' }],
      },
      {
        anchor: 'sidimote',
        name: 'Sidimote',
        guides: [{ title: 'Encender la mecha', slug: 'encender-la-mecha' }],
      },
    ])
  })

  it('una zona sin publicar no sale', () => {
    expect(worldZones(picks, view(zone('astrub', 'Astrub', { off: true })), [])).toEqual([])
  })

  it('cada zona tiene un sitio al que mirar: en el mapamundi o en su propio mapa', () => {
    for (const { anchor } of WORLD_ZONES)
      expect(anchor in WORLD_VIEWS || anchor in OWN_MAPS, anchor).toBe(true)
  })
})

describe('las misiones muy leídas de la portada', () => {
  const picks = [
    { slug: 'aqui-huele-a-gas', anchor: 'astrub' },
    { slug: 'ya-no-existe', anchor: 'astrub' },
    { slug: 'los-monologos-de-la-vacuna', anchor: 'isla-de-frigost' },
  ]
  const guides: Parameters<typeof wellReadGuides>[2] = [
    ['Los monólogos de la vacuna', 'los-monologos-de-la-vacuna', null, 100],
    ['Aquí huele a gas', 'aqui-huele-a-gas', null, 25],
  ]

  it('las publicadas, en el orden de la portada, con su título y el nombre de su zona', () => {
    const zones = view(zone('isla-de-frigost', 'Isla de Frigost'), zone('astrub', 'Astrub'))
    expect(wellReadGuides(picks, zones, guides)).toEqual([
      { slug: 'aqui-huele-a-gas', title: 'Aquí huele a gas', zone: 'Astrub' },
      {
        slug: 'los-monologos-de-la-vacuna',
        title: 'Los monólogos de la vacuna',
        zone: 'Isla de Frigost',
      },
    ])
  })

  it('una sin su zona publicada sale sin nombre de zona', () => {
    const zones = view(zone('astrub', 'Astrub', { off: true }))
    expect(wellReadGuides(picks.slice(0, 1), zones, guides)).toEqual([
      { slug: 'aqui-huele-a-gas', title: 'Aquí huele a gas' },
    ])
  })

  it('son cuatro distintas, como caben en el hueco del hero', () => {
    expect(new Set(WELL_READ.map(({ slug }) => slug)).size).toBe(4)
  })
})

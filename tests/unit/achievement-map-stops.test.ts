import sharp from 'sharp'
import { describe, expect, it } from 'vitest'

import { mapStops } from '@/lib/achievements/map-stops'
import territories from '../../public/img/metalogros/contornos.json'
import { ZONE_FEET, ZONE_VIEWS, ZONE_WORLDS } from '@/lib/achievements/zone-places'
import { worldById } from '@/lib/guides/worlds'

const NOWHERE = new Set<number>()

describe('por dónde pasa un logro en el mapamundi', () => {
  it('son los sitios de los objetivos y el de inicio, cada uno una vez y en su orden', () => {
    const quest = {
      startPositions: [{ x: 4, y: -19 }],
      stages: [
        {
          objectives: [
            { x: 4, y: -19 },
            { x: 0, y: 0 },
          ],
        },
        { objectives: [{ x: 0, y: 0 }, {}] },
      ],
    }
    expect(mapStops([quest, quest], NOWHERE)).toEqual([
      [6793, 4025],
      [6515, 4969],
    ])
  })

  it('no salen los de otro mundo ni los que caen en el borde del papel', () => {
    const quest = {
      stages: [
        {
          objectives: [
            { x: 1, y: 1, subAreaId: 900 },
            { x: -92, y: 0 },
            { x: 2, y: 2, subAreaId: 95 },
          ],
        },
      ],
    }
    expect(mapStops([quest], new Set([900]))).toEqual([[6654, 5068]])
    expect(mapStops([null], NOWHERE)).toEqual([])
  })
})

describe('el sitio de cada zona', () => {
  const { width, height } = worldById(1)!

  it('cada zona con vista tiene su contorno y a su personaje de pie en el mapa', () => {
    expect(Object.keys(territories).sort()).toEqual(Object.keys(ZONE_VIEWS).sort())
    for (const [anchor, [x, y]] of Object.entries(ZONE_FEET)) {
      expect(anchor in ZONE_VIEWS || anchor in ZONE_WORLDS, anchor).toBe(true)
      expect(x > 0 && x < width && y > 0 && y < height, anchor).toBe(true)
    }
    for (const { path } of Object.values(territories)) expect(path).toMatch(/^M[-\d, LMQZ]+Z$/)
  })

  it.each(Object.entries(ZONE_WORLDS))('%s tiene su portal y sus mundos', async (anchor, ids) => {
    expect(ids.every((id) => worldById(id))).toBe(true)
    const portal = await sharp(`public/img/metalogros/portal-${anchor}.avif`).metadata()
    expect([portal.width, portal.height]).toEqual([256, 256])
  })
})

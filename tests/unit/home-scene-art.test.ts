import sharp from 'sharp'
import { describe, expect, it } from 'vitest'

import { SCENE_ART } from '@/components/home/scene-art'

// El ancho y el alto se escriben a mano en scene-art.ts: si no son los del archivo, la página
// salta al cargarlo.

describe('el arte de las escenas de la portada', () => {
  it.each(SCENE_ART.map((art) => [art.src, art] as const))(
    '%s mide lo que dice',
    async (src, art) => {
      const { width, height } = await sharp(`public${src}`).metadata()
      expect([width, height]).toEqual([art.width, art.height])
      for (const [, url, w] of (art.srcSet ?? '').matchAll(/(\S+) (\d+)w/g))
        expect((await sharp(`public${url}`).metadata()).width).toBe(Number(w))
    },
  )
})

import sharp from 'sharp'
import { describe, expect, it } from 'vitest'

import { classArt, classLoop, heroLoop, heroMage, SCENE_ART } from '@/components/home/scene-art'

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

  // El navegador guarda /img un día por su nombre: con los del hipermago anterior, quien ya lo
  // había visto tenía la figura quieta nueva y, a los 3 s, el bucle viejo.
  it('Torrente-Arcano no usa los nombres del hipermago al que reemplazó', async () => {
    const urls = [
      heroMage.src,
      ...Object.values(heroLoop),
      classArt('torrente-arcano').src,
      ...Object.values(classLoop('torrente-arcano')),
    ]
    for (const url of urls) {
      expect(url).toMatch(/\/(clase-)?torrente-arcano[.-]/)
      expect((await sharp(`public${url}`).metadata()).width).toBeGreaterThan(0)
    }
  })
})

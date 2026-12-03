import { describe, expect, it } from 'vitest'

import { PUBLIC_IMAGE_CACHE_CONTROL, publicImageHeaders } from '@/lib/site/public-image-headers'

// Las imágenes de public/img (huevos del modo, arte del juego, la portada) salían con
// `max-age=0`: la CDN de Railway no las guardaba y cada visita las revalidaba contra la web.

describe('publicImageHeaders', () => {
  it('cachea public/img un día en el navegador y en la CDN, y una semana servida vieja', async () => {
    expect(PUBLIC_IMAGE_CACHE_CONTROL).toBe('public, max-age=86400, stale-while-revalidate=604800')
    expect(await publicImageHeaders()).toEqual([
      {
        source: '/img/:path*',
        headers: [{ key: 'Cache-Control', value: PUBLIC_IMAGE_CACHE_CONTROL }],
      },
    ])
  })

  it('no es immutable: los archivos de public/img no llevan hash y un despliegue los cambia', () => {
    expect(PUBLIC_IMAGE_CACHE_CONTROL).not.toContain('immutable')
  })
})

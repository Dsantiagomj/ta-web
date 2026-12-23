import { describe, expect, it } from 'vitest'

import {
  SEARCH_PAGE_CACHE_CONTROL,
  SITEMAP_CACHE_CONTROL,
  searchPageHeaders,
} from '@/lib/site/edge-cache'

// Cada visita de un robot a /sitemap.xml y a /buscar llegaba a la web (SA-14).

describe('lo que la CDN guarda de las rutas dinámicas', () => {
  it('el sitemap, una hora; el navegador, nada', () => {
    expect(SITEMAP_CACHE_CONTROL).toBe('public, max-age=0, s-maxage=3600')
  })

  it('/buscar, cinco minutos: esta cabecera también sale con un error', async () => {
    expect(SEARCH_PAGE_CACHE_CONTROL).toBe('public, max-age=0, s-maxage=300')
    expect(await searchPageHeaders()).toEqual([
      {
        source: '/buscar',
        headers: [{ key: 'Cache-Control', value: SEARCH_PAGE_CACHE_CONTROL }],
      },
    ])
  })

  // Railway sirve la copia vieja durante todo el stale-while-revalidate, y vaciar el HTML no
  // alcanza al XML: sin él, lo publicado tarda como mucho el s-maxage.
  it('ninguna se sirve vieja pasado su s-maxage', () => {
    for (const value of [SITEMAP_CACHE_CONTROL, SEARCH_PAGE_CACHE_CONTROL]) {
      expect(value).not.toContain('stale-')
    }
  })
})

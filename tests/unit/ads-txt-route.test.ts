import { afterEach, describe, expect, it, vi } from 'vitest'

const loadAdsSettings = vi.hoisted(() => vi.fn())
vi.mock('@/lib/ads/load', () => ({ loadAdsSettings }))

import { GET } from '@/app/ads.txt/route'
import { ADSENSE_PUBLISHER, resolveAds } from '@/lib/ads/networks'

afterEach(() => loadAdsSettings.mockReset())

describe('/ads.txt', () => {
  it('sirve, como texto, las líneas de las redes activas del panel', async () => {
    loadAdsSettings.mockResolvedValue(
      resolveAds({
        enabled: false,
        networks: [
          { active: true, script: 'https://a.example/a.js', adsTxt: 'a.com, 1, DIRECT' },
          { active: false, script: 'https://b.example/b.js', adsTxt: 'b.com, 2, DIRECT' },
        ],
      }),
    )
    const response = await GET()
    expect(response.status).toBe(200)
    expect(response.headers.get('content-type')).toBe('text/plain; charset=utf-8')
    expect(response.headers.get('cache-control')).toBe('public, max-age=300')
    const lines = (await response.text()).split('\n')
    expect(lines[0]).toMatch(/^#/)
    expect(lines.slice(1)).toEqual(['a.com, 1, DIRECT', ''])
  })

  it('sin guardar nunca el panel, declara la cuenta de AdSense', async () => {
    loadAdsSettings.mockResolvedValue(resolveAds(undefined))
    expect(await (await GET()).text()).toContain(
      `google.com, ${ADSENSE_PUBLISHER}, DIRECT, f08c47fec0942fa0`,
    )
  })
})

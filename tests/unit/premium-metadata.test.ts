import { describe, expect, it, vi } from 'vitest'

import { generateMetadata } from '@/app/(frontend)/premium/[[...ruta]]/page'
import { premiumStrings } from '@/components/premium/premium-strings'
import { resolveSiteSettings } from '@/lib/site-copy/resolve'

vi.mock('@/app/(frontend)/site-data', () => ({
  loadSiteSettings: async () => resolveSiteSettings(null),
}))

// SA-20: /premium está en el sitemap y se comparte; lleva los mismos metadatos que un índice.
describe('metadatos de /premium', () => {
  it('título, descripción, canónica y Open Graph de sus textos', async () => {
    const { title, description } = premiumStrings.seo
    expect(await generateMetadata()).toMatchObject({
      title,
      description,
      alternates: { canonical: '/premium' },
      openGraph: {
        type: 'website',
        title,
        description,
        url: '/premium',
        siteName: 'Torrente Arcano',
      },
      twitter: { card: 'summary_large_image' },
    })
  })

  it('la descripción cabe en un resultado de búsqueda y no habla de cobros', () => {
    const { title, description } = premiumStrings.seo
    expect(title.length).toBeLessThanOrEqual(60)
    expect(description.length).toBeLessThanOrEqual(155)
    expect(`${title} ${description}`).not.toMatch(/Beta|Concedido|Sin coste|fundador|pagos|precio/i)
  })
})

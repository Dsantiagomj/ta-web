import { describe, expect, it } from 'vitest'

import { ACHIEVEMENT_PAGES_REVALIDATE } from '@/lib/achievements/cache'
import { CHECKLISTS_REVALIDATE } from '@/lib/checklists/cache'
import { DOFUS_GUIDES_REVALIDATE } from '@/lib/dofus-guides/cache'
import { GUIDE_PAGES_REVALIDATE } from '@/lib/guides/cache'
import { PAGES_REVALIDATE } from '@/lib/pages/cache'
import { REDIRECTS_REVALIDATE } from '@/lib/redirects/cache'
import { SECTION_PAGES_REVALIDATE } from '@/lib/section-pages/cache'
import { DATA_CACHE_REVALIDATE } from '@/lib/site/data-cache'
import { SITE_COPY_REVALIDATE } from '@/lib/site-copy/cache'

// Las páginas se regeneran cada diez minutos (static-pages.test.ts), pero lo leído de Postgres
// dura un día: regenerar una página solo lee la caché de datos, y Neon puede dormir.
describe('la caché de datos', () => {
  it('dura un día', () => {
    expect(DATA_CACHE_REVALIDATE).toBe(86400)
  })

  it('es la misma para todas las lecturas con etiqueta', () => {
    expect([
      GUIDE_PAGES_REVALIDATE,
      ACHIEVEMENT_PAGES_REVALIDATE,
      DOFUS_GUIDES_REVALIDATE,
      CHECKLISTS_REVALIDATE,
      PAGES_REVALIDATE,
      SECTION_PAGES_REVALIDATE,
      SITE_COPY_REVALIDATE,
      REDIRECTS_REVALIDATE,
    ]).toEqual(Array(8).fill(DATA_CACHE_REVALIDATE))
  })
})

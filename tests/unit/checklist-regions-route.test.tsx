import { beforeEach, describe, expect, it, vi } from 'vitest'

import type { SoulsReadData } from '@/lib/checklists/souls'

// GET /api/regiones/<slug> (DESIGN.md, Souls checklist): la vista por región de una checklist de
// almas publicada, para quien tiene Premium. Quién entra lo mira memberRoute (su contrato está en
// tests/integration/member-route-contract.test.ts); aquí, qué pinta la ruta.

const found = vi.hoisted(() => ({ value: null as unknown }))
vi.mock('@/lib/checklists/published', () => ({ loadChecklist: async () => found.value }))
vi.mock('@/app/(frontend)/known-slug', () => ({ isKnownSlug: async () => true }))
vi.mock('@/lib/members/route', () => ({
  memberRoute: (_request: Request, _deps: unknown, _rules: unknown, run: () => Promise<Response>) =>
    run(),
}))
vi.mock('@/app/(frontend)/[slug]/slug-page', () => ({
  titled: async (_slug: string, data: object) => data,
}))

const { GET } = await import('@/app/(frontend)/api/regiones/[slug]/route')

const souls: SoulsReadData = {
  stages: [{ objectives: [{ kind: 'bring', monsterId: 928, text: 'Lleva 1 alma' }] }],
  monsters: { 928: { name: 'Mob Lasponja', levels: [20], boss: true, subAreaId: 1 } },
  subareas: { 1: { name: 'Castillo de Arena', areaName: 'Astrub' } },
  dungeons: [{ name: 'Castillo de Arena', level: 25, bosses: [928] }],
} as unknown as SoulsReadData

const checklist = (kind: string, state = 'published') => ({
  checklist: {
    id: 9,
    name: 'Almas del Ocre',
    slug: 'lista-ocre',
    kind,
    state,
    legacyHref: 'https://www.torrentearcano.com/lista-ocre',
    updatedAt: '2026-11-14T00:00:00.000Z',
  },
  souls,
  siteUrl: 'https://torrentearcano.com',
  preview: false,
})

const get = (slug = 'lista-ocre') =>
  GET(new Request(`https://torrentearcano.com/api/regiones/${slug}`), {
    params: Promise.resolve({ slug }),
  })

beforeEach(() => {
  found.value = checklist('souls')
})

describe('GET /api/regiones/<slug>', () => {
  it('pinta la vista por región, sin guardarse en ninguna caché', async () => {
    const response = await get()
    expect(response.status).toBe(200)
    expect(response.headers.get('Content-Type')).toBe('text/html; charset=utf-8')
    expect(response.headers.get('Cache-Control')).toBe('private, no-store')
    const html = await response.text()
    expect(html).toContain('data-sl-view="region"')
    expect(html).not.toContain('data-sl-view="stage"')
    expect(html).toContain('Astrub')
    expect(html).toContain('Mob Lasponja')
  })

  it('404 si no hay checklist, si no es de almas o si está En preparación', async () => {
    found.value = null
    expect((await get('nada')).status).toBe(404)
    found.value = checklist('steps')
    expect((await get()).status).toBe(404)
    found.value = checklist('souls', 'preparing')
    expect((await get()).status).toBe(404)
  })
})

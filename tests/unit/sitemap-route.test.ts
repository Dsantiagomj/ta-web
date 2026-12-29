import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { newsDays } from '@/lib/news/news'
import { SITEMAP_CACHE_CONTROL } from '@/lib/site/edge-cache'

const readSitemapData = vi.hoisted(() => vi.fn())
vi.mock('@payload-config', () => ({ default: {} }))
vi.mock('payload', () => ({ getPayload: async () => ({}) }))
vi.mock('next/cache', () => ({ unstable_cache: (read: () => unknown) => read }))
vi.mock('@/lib/seo/read-sitemap', () => ({ readSitemapData }))

const { GET } = await import('@/app/sitemap.xml/route')

const DATA = {
  questGuides: [{ slug: 'aprendizaje-escudero', updatedAt: '2026-11-01T10:00:00.000Z' }],
  achievementPages: [],
  achievementGroups: [],
  dofusGuides: [],
  dofusIndexUpdatedAt: null,
  checklists: [],
  pages: [],
}

beforeEach(() => {
  readSitemapData.mockReset()
})
afterEach(() => vi.unstubAllEnvs())

describe('GET /sitemap.xml', () => {
  it('responde el XML con la cabecera para la CDN', async () => {
    readSitemapData.mockResolvedValue(DATA)
    const response = await GET()
    expect(response.status).toBe(200)
    expect(response.headers.get('content-type')).toBe('application/xml')
    expect(response.headers.get('cache-control')).toBe(SITEMAP_CACHE_CONTROL)
    const xml = await response.text()
    expect(xml).toContain('/aprendizaje-escudero</loc>')
    expect(xml.match(/\/premium<\/loc>/g)).toHaveLength(1)
    for (const path of ['/almanax', '/juegos', '/juegos/mapa', '/juegos/monstruo'])
      expect(xml).toContain(`${path}</loc>`)
    // Las novedades cambian con la última que ya salió, no con la propuesta del próximo release.
    expect(xml).toContain(
      `/novedades</loc>\n<lastmod>${newsDays()[0].date}T00:00:00.000Z</lastmod>`,
    )
  })

  it('lo de las cuentas entra solo encendido y abierto a todos', async () => {
    const PLACES = ['/planificador', '/tablero', '/intercambios']
    const listed = async () => {
      readSitemapData.mockResolvedValue(DATA)
      const xml = await (await GET()).text()
      return PLACES.filter((path) => xml.includes(`${path}</loc>`))
    }
    vi.stubEnv('MEMBERS_ENABLED', '')
    vi.stubEnv('BOARD_ENABLED', '1')
    vi.stubEnv('TRADES_ENABLED', '1')
    expect(await listed()).toEqual([])

    vi.stubEnv('MEMBERS_ENABLED', '1')
    expect(await listed()).toEqual(PLACES)

    vi.stubEnv('TRADES_ENABLED', '')
    expect(await listed()).toEqual(['/planificador', '/tablero'])

    vi.stubEnv('MEMBERS_BETA', '1')
    expect(await listed()).toEqual([])
  })

  // Con la cabecera en next.config, un 500 salía con s-maxage y la CDN lo guardaba una hora.
  it('si la lectura falla, no hay respuesta que guardar', async () => {
    readSitemapData.mockRejectedValue(new Error('sin base'))
    await expect(GET()).rejects.toThrow('sin base')
  })
})

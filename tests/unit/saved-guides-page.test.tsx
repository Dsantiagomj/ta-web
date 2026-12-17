import { renderToStaticMarkup } from 'react-dom/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import GuardadasPage, { metadata } from '@/app/(frontend)/guardadas/page'
import SinConexionPage, {
  generateStaticParams,
  metadata as fallbackMetadata,
  revalidate,
} from '@/app/(frontend)/sin-conexion/[[...ruta]]/page'
import { offlineUiStrings as s } from '@/components/offline/offline-strings'

// PREM-14: /guardadas pide la sesión (y vuelve a ella tras entrar); con Premium monta la isla,
// gratis o con el Premium terminado, el candado. /sin-conexion es ISR y sin datos de nadie.

const requireMember = vi.hoisted(() => vi.fn())
vi.mock('@/lib/members/require-member', () => ({ requireMember }))
vi.mock('@/components/offline/SavedGuidesIsland', () => ({
  SavedGuidesIsland: () => <div data-island="guardadas" />,
}))
vi.mock('@/components/offline/OfflineFallback', () => ({
  OfflineFallback: () => <div data-island="sin-conexion" />,
}))

const page = async (plan: string) => {
  requireMember.mockResolvedValueOnce({ signedIn: true, plan, profiles: [] })
  return renderToStaticMarkup(await GuardadasPage())
}

beforeEach(() => requireMember.mockReset())

describe('/guardadas', () => {
  it('pide la sesión volviendo a /guardadas y no se indexa', async () => {
    await page('premium')
    expect(requireMember).toHaveBeenCalledWith('/guardadas')
    expect(metadata.robots).toEqual({ index: false, follow: false })
  })

  it('con Premium, la isla con la lista; sin candado', async () => {
    const html = await page('premium')
    expect(html).toContain(s.page.title)
    expect(html).toContain('data-island="guardadas"')
    expect(html).not.toContain('mb-lock')
  })

  it('gratis, el candado con «Ver Premium» y sin la lista', async () => {
    const html = await page('free')
    expect(html).toContain('mb-lock--slot')
    expect(html).toContain('href="/premium"')
    expect(html).not.toContain('data-island')
    expect(html).not.toContain(s.page.lapsedTitle)
  })

  it('con el Premium terminado, el aviso de que las copias se borraron y el candado', async () => {
    const html = await page('lapsed')
    expect(html).toContain(s.page.lapsedTitle)
    expect(html).toContain('mb-lock--slot')
    expect(html).not.toContain('data-island')
  })
})

describe('/sin-conexion', () => {
  it('ISR sin pintarse en el build, sin indexar, con la isla que lee las copias del dispositivo', async () => {
    expect(revalidate).toBe(86400)
    expect(generateStaticParams()).toEqual([])
    expect(fallbackMetadata.robots).toEqual({ index: false, follow: false })
    const html = renderToStaticMarkup(await SinConexionPage({ params: Promise.resolve({}) }))
    expect(html).toContain(s.fallback.title)
    expect(html).toContain('data-island="sin-conexion"')
  })

  it('solo en su propia dirección: /sin-conexion/otra es 404', async () => {
    await expect(SinConexionPage({ params: Promise.resolve({ ruta: ['otra'] }) })).rejects.toThrow()
  })
})

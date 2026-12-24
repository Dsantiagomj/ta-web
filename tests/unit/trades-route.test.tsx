import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import IntercambiosPage, { metadata } from '@/app/(frontend)/intercambios/page'

// /intercambios (C2): por petición, con sesión y solo con los intercambios encendidos.

const requireMember = vi.hoisted(() => vi.fn())
vi.mock('@/lib/members/require-member', () => ({ requireMember }))
const TradesPage = vi.hoisted(() => vi.fn(() => null))
vi.mock('@/components/trades/TradesPage', () => ({ TradesPage }))
const readTradeSoulViews = vi.hoisted(() => vi.fn(async () => ({ href: '/las-almas', souls: [] })))
vi.mock('@/lib/trades/souls-cache', () => ({ readTradeSoulViews }))

const page = async (search: Record<string, string | string[]> = {}) =>
  renderToStaticMarkup(await IntercambiosPage({ searchParams: Promise.resolve(search) }))
const trades = { unread: 1, turns: 2 }
const account = { signedIn: true, plan: 'premium', profiles: [], trades }

beforeEach(() => {
  vi.stubEnv('MEMBERS_ENABLED', '1')
  vi.stubEnv('TRADES_ENABLED', '1')
  requireMember.mockReset().mockResolvedValue(account)
})
afterEach(() => vi.unstubAllEnvs())

describe('/intercambios', () => {
  it('pide la sesión volviendo a lo que se quería ver, y no se indexa', async () => {
    await page({ ver: 'mios', cambio: 't1', otra: 'cosa' })
    expect(requireMember).toHaveBeenCalledWith('/intercambios?ver=mios&cambio=t1')
    expect(TradesPage).toHaveBeenCalledWith(
      { premium: true, news: trades, profiles: [], catalog: [], listHref: '/las-almas' },
      undefined,
    )
    expect(metadata.robots).toEqual({ index: false, follow: false })
  })

  it('apagado es un 404 sin mirar la sesión', async () => {
    vi.stubEnv('TRADES_ENABLED', '')
    await expect(page()).rejects.toThrow()
    expect(requireMember).not.toHaveBeenCalled()
  })

  it('a una cuenta sin intercambios también', async () => {
    requireMember.mockResolvedValue({ ...account, trades: undefined })
    await expect(page()).rejects.toThrow()
  })
})

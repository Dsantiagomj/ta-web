import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import IntercambiosPage, { generateMetadata } from '@/app/(frontend)/intercambios/page'

// /intercambios (C2): por petición y solo con los intercambios encendidos. Con sesión, los intercambios;
// sin ella, qué son (AU-32), y lo que pide algo concreto pasa antes por /entrar.

const requireMember = vi.hoisted(() => vi.fn())
const currentAccount = vi.hoisted(() => vi.fn())
vi.mock('@/lib/members/require-member', () => ({ requireMember, currentAccount }))
const MemberTrades = vi.hoisted(() => vi.fn(() => null))
vi.mock('@/components/trades/MemberTrades', () => ({ MemberTrades }))
const readTradeSoulViews = vi.hoisted(() => vi.fn(async () => ({ href: '/las-almas', souls: [] })))
vi.mock('@/lib/trades/souls-cache', () => ({ readTradeSoulViews }))

vi.mock('@/app/(frontend)/site-data', () => ({
  loadSiteSettings: async () => ({ name: 'Torrente Arcano', description: '', ogImage: null }),
}))

const page = async (search: Record<string, string | string[]> = {}) =>
  renderToStaticMarkup(await IntercambiosPage({ searchParams: Promise.resolve(search) }))
const trades = { unread: 1, turns: 2 }
const account = { signedIn: true, plan: 'premium', profiles: [], trades }

beforeEach(() => {
  vi.stubEnv('MEMBERS_ENABLED', '1')
  vi.stubEnv('TRADES_ENABLED', '1')
  vi.stubEnv('BOARD_ENABLED', '1')
  requireMember.mockReset().mockResolvedValue(account)
  currentAccount.mockReset().mockResolvedValue(account)
  MemberTrades.mockClear()
  readTradeSoulViews.mockClear()
})
afterEach(() => vi.unstubAllEnvs())

describe('/intercambios', () => {
  it('se indexa con su dirección limpia, y en la beta no', async () => {
    const open = await generateMetadata()
    expect(open).toMatchObject({
      title: 'Intercambio de almas de Dofus',
      alternates: { canonical: '/intercambios' },
    })
    expect(open.robots).toBeUndefined()

    vi.stubEnv('MEMBERS_BETA', '1')
    expect((await generateMetadata()).robots).toEqual({ index: false, follow: false })
  })

  it('pide la sesión volviendo a lo que se quería ver', async () => {
    await page({ ver: 'mios', cambio: 't1', otra: 'cosa' })
    expect(requireMember).toHaveBeenCalledWith('/intercambios?ver=mios&cambio=t1')
    expect(MemberTrades).toHaveBeenCalledWith(
      { premium: true, news: trades, profiles: [], catalog: [], listHref: '/las-almas' },
      undefined,
    )
  })

  it('con sesión y sin pedir nada concreto, abre los intercambios de siempre', async () => {
    await page({ otra: 'cosa' })
    expect(requireMember).not.toHaveBeenCalled()
    expect(MemberTrades).toHaveBeenCalledOnce()
  })

  it('sin sesión cuenta qué son sin leer nada, y sus botones vuelven aquí', async () => {
    currentAccount.mockResolvedValue({ signedIn: false })
    const html = await page()
    expect(MemberTrades).not.toHaveBeenCalled()
    expect(readTradeSoulViews).not.toHaveBeenCalled()
    expect(html).toContain('href="/entrar/registro?next=%2Fintercambios"')
    expect(html).toContain('href="/entrar?next=%2Fintercambios"')
    expect(html).toContain('href="/tablero"')
  })

  it('sin sesión no nombra el tablero si está apagado', async () => {
    vi.stubEnv('BOARD_ENABLED', '')
    currentAccount.mockResolvedValue({ signedIn: false })
    expect(await page()).not.toContain('/tablero')
  })

  it('en la beta cerrada, sin sesión se va a entrar: no invita a crear una cuenta', async () => {
    vi.stubEnv('MEMBERS_BETA', '1')
    requireMember.mockRejectedValue(new Error('NEXT_REDIRECT'))
    await expect(page()).rejects.toThrow('NEXT_REDIRECT')
    expect(requireMember).toHaveBeenCalledWith('/intercambios')
    expect(currentAccount).not.toHaveBeenCalled()
  })

  it('apagado es un 404 sin mirar la sesión', async () => {
    vi.stubEnv('TRADES_ENABLED', '')
    await expect(page()).rejects.toThrow()
    expect(requireMember).not.toHaveBeenCalled()
    expect(currentAccount).not.toHaveBeenCalled()
  })

  it('a una cuenta sin intercambios también', async () => {
    currentAccount.mockResolvedValue({ ...account, trades: undefined })
    await expect(page()).rejects.toThrow()
  })
})

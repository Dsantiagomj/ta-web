import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import TableroPage, { generateMetadata } from '@/app/(frontend)/tablero/page'

// /tablero (C1): por petición y solo con el tablero encendido. Con sesión, el tablero; sin ella, qué es
// (AU-32), y lo que pide algo concreto pasa antes por /entrar.

const requireMember = vi.hoisted(() => vi.fn())
const currentAccount = vi.hoisted(() => vi.fn())
vi.mock('@/lib/members/require-member', () => ({ requireMember, currentAccount }))
const MemberBoard = vi.hoisted(() => vi.fn(() => null))
vi.mock('@/components/board/MemberBoard', () => ({ MemberBoard }))

vi.mock('@/app/(frontend)/site-data', () => ({
  loadSiteSettings: async () => ({ name: 'Torrente Arcano', description: '', ogImage: null }),
}))

const page = async (search: Record<string, string | string[]> = {}) =>
  renderToStaticMarkup(await TableroPage({ searchParams: Promise.resolve(search) }))
const account = { signedIn: true, plan: 'premium', profiles: [], board: { unread: 2, levels: {} } }

beforeEach(() => {
  vi.stubEnv('MEMBERS_ENABLED', '1')
  vi.stubEnv('BOARD_ENABLED', '1')
  vi.stubEnv('TRADES_ENABLED', '1')
  requireMember.mockReset().mockResolvedValue(account)
  currentAccount.mockReset().mockResolvedValue(account)
  MemberBoard.mockClear()
})
afterEach(() => vi.unstubAllEnvs())

describe('/tablero', () => {
  it('se indexa con su dirección limpia, y en la beta no', async () => {
    const open = await generateMetadata()
    expect(open).toMatchObject({
      title: 'Tablero: encuentra grupo en Dofus',
      alternates: { canonical: '/tablero' },
    })
    expect(open.robots).toBeUndefined()

    vi.stubEnv('MEMBERS_BETA', '1')
    expect((await generateMetadata()).robots).toEqual({ index: false, follow: false })
  })

  it('pide la sesión volviendo a lo que se quería ver', async () => {
    await page({ ver: 'mios', anuncio: 'a1', otra: 'cosa' })
    expect(requireMember).toHaveBeenCalledWith('/tablero?ver=mios&anuncio=a1')
    expect(MemberBoard).toHaveBeenCalledWith(
      { premium: true, unread: 2, profiles: [], levels: {} },
      undefined,
    )
  })

  it('con sesión y sin pedir nada concreto, abre el tablero de siempre', async () => {
    await page({ otra: 'cosa' })
    expect(requireMember).not.toHaveBeenCalled()
    expect(MemberBoard).toHaveBeenCalledOnce()
  })

  it('sin sesión cuenta qué es, y sus botones vuelven aquí', async () => {
    currentAccount.mockResolvedValue({ signedIn: false })
    const html = await page()
    expect(MemberBoard).not.toHaveBeenCalled()
    expect(html).toContain('href="/entrar/registro?next=%2Ftablero"')
    expect(html).toContain('href="/entrar?next=%2Ftablero"')
    expect(html).toContain('href="/intercambios"')
  })

  it('sin sesión no nombra los intercambios si están apagados', async () => {
    vi.stubEnv('TRADES_ENABLED', '')
    currentAccount.mockResolvedValue({ signedIn: false })
    expect(await page()).not.toContain('/intercambios')
  })

  it('en la beta cerrada, sin sesión se va a entrar: no invita a crear una cuenta', async () => {
    vi.stubEnv('MEMBERS_BETA', '1')
    requireMember.mockRejectedValue(new Error('NEXT_REDIRECT'))
    await expect(page()).rejects.toThrow('NEXT_REDIRECT')
    expect(requireMember).toHaveBeenCalledWith('/tablero')
    expect(currentAccount).not.toHaveBeenCalled()
  })

  it('a una cuenta sin tablero, un 404', async () => {
    currentAccount.mockResolvedValue({ ...account, board: undefined })
    await expect(page()).rejects.toThrow()
  })

  it('apagado es un 404 sin mirar la sesión', async () => {
    vi.stubEnv('BOARD_ENABLED', '')
    await expect(page()).rejects.toThrow()
    expect(requireMember).not.toHaveBeenCalled()
    expect(currentAccount).not.toHaveBeenCalled()
  })
})

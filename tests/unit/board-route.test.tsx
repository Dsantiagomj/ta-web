import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import TableroPage, { metadata } from '@/app/(frontend)/tablero/page'

// /tablero (C1): por petición, con sesión y solo con el tablero encendido.

const requireMember = vi.hoisted(() => vi.fn())
vi.mock('@/lib/members/require-member', () => ({ requireMember }))
const BoardPage = vi.hoisted(() => vi.fn(() => null))
vi.mock('@/components/board/BoardPage', () => ({ BoardPage }))

const page = async (search: Record<string, string | string[]> = {}) =>
  renderToStaticMarkup(await TableroPage({ searchParams: Promise.resolve(search) }))
const account = { signedIn: true, plan: 'premium', profiles: [], board: { unread: 2, levels: {} } }

beforeEach(() => {
  vi.stubEnv('MEMBERS_ENABLED', '1')
  vi.stubEnv('BOARD_ENABLED', '1')
  requireMember.mockReset().mockResolvedValue(account)
})
afterEach(() => vi.unstubAllEnvs())

describe('/tablero', () => {
  it('pide la sesión volviendo a lo que se quería ver, y no se indexa', async () => {
    await page({ ver: 'mios', anuncio: 'a1', otra: 'cosa' })
    expect(requireMember).toHaveBeenCalledWith('/tablero?ver=mios&anuncio=a1')
    expect(BoardPage).toHaveBeenCalledWith(
      { premium: true, unread: 2, profiles: [], levels: {} },
      undefined,
    )
    expect(metadata.robots).toEqual({ index: false, follow: false })
  })

  it('apagado es un 404 sin mirar la sesión', async () => {
    vi.stubEnv('BOARD_ENABLED', '')
    await expect(page()).rejects.toThrow()
    expect(requireMember).not.toHaveBeenCalled()
  })
})

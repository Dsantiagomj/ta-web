import { beforeEach, describe, expect, it, vi } from 'vitest'

const { redirect, notFound, getAccount, getViewer } = vi.hoisted(() => ({
  redirect: vi.fn((to: string) => {
    throw new Error(`REDIRECT ${to}`)
  }),
  notFound: vi.fn(() => {
    throw new Error('NOT_FOUND')
  }),
  getAccount: vi.fn(),
  getViewer: vi.fn(),
}))
vi.mock('next/navigation', () => ({ redirect, notFound }))
vi.mock('next/headers', () => ({ headers: async () => new Headers() }))
vi.mock('@/lib/members/account', () => ({ getAccount }))
vi.mock('@/lib/members/viewer', () => ({ getViewer }))

import { redirectIfSignedIn, requireMember } from '@/lib/members/require-member'

const signedIn = {
  signedIn: true,
  name: 'Mariana',
  email: 'm@x.co',
  profiles: [{ id: 'p1', name: 'Lin', isDefault: true, breedId: 4, gender: 'f', server: 'Dakal' }],
}

beforeEach(() => {
  redirect.mockClear()
  getAccount.mockReset()
  getViewer.mockReset()
  vi.unstubAllEnvs()
  vi.stubEnv('MEMBERS_ENABLED', '1')
})

describe('con las cuentas apagadas', () => {
  it('requireMember responde 404 sin leer la sesión', async () => {
    vi.stubEnv('MEMBERS_ENABLED', '')
    await expect(requireMember('/cuenta')).rejects.toThrow('NOT_FOUND')
    expect(getAccount).not.toHaveBeenCalled()
    expect(getViewer).not.toHaveBeenCalled()
  })

  it('redirectIfSignedIn responde 404 sin leer la sesión', async () => {
    vi.stubEnv('MEMBERS_ENABLED', '')
    await expect(redirectIfSignedIn('/cuenta')).rejects.toThrow('NOT_FOUND')
    expect(getAccount).not.toHaveBeenCalled()
    expect(getViewer).not.toHaveBeenCalled()
  })
})

describe('requireMember', () => {
  it('sin sesión manda a /entrar con el destino', async () => {
    getAccount.mockResolvedValue({ signedIn: false })
    await expect(requireMember('/cuenta/personaje')).rejects.toThrow(
      'REDIRECT /entrar?next=%2Fcuenta%2Fpersonaje',
    )
  })

  it('un destino sospechoso no viaja en la URL', async () => {
    getAccount.mockResolvedValue({ signedIn: false })
    await expect(requireMember('//evil.example')).rejects.toThrow('REDIRECT /entrar')
    expect(redirect).toHaveBeenCalledWith('/entrar')
  })

  it('con sesión devuelve la cuenta', async () => {
    const viewer = { signedIn: true, memberId: 'm1' }
    getViewer.mockResolvedValue(viewer)
    getAccount.mockResolvedValue(signedIn)
    await expect(requireMember('/cuenta')).resolves.toBe(signedIn)
    // La sesión ya leída pasa a la cuenta, que no la lee otra vez.
    expect(getAccount).toHaveBeenCalledWith(expect.any(Headers), { viewer })
    expect(redirect).not.toHaveBeenCalled()
  })
})

describe('redirectIfSignedIn', () => {
  it('con sesión va al next validado', async () => {
    getAccount.mockResolvedValue(signedIn)
    await expect(redirectIfSignedIn('/cuenta/privacidad')).rejects.toThrow(
      'REDIRECT /cuenta/privacidad',
    )
  })

  it('con sesión pero sin personaje pasa antes por /cuenta/bienvenida (S3)', async () => {
    getAccount.mockResolvedValue({ ...signedIn, profiles: [] })
    await expect(redirectIfSignedIn('/cuenta/privacidad')).rejects.toThrow(
      'REDIRECT /cuenta/bienvenida?next=%2Fcuenta%2Fprivacidad',
    )
    getAccount.mockResolvedValue({
      ...signedIn,
      profiles: [{ ...signedIn.profiles[0], breedId: null }],
    })
    await expect(redirectIfSignedIn('//evil.example')).rejects.toThrow(
      'REDIRECT /cuenta/bienvenida?next=%2Fcuenta',
    )
  })

  it('con sesión y un next malo va a /cuenta', async () => {
    getAccount.mockResolvedValue(signedIn)
    await expect(redirectIfSignedIn('//evil.example')).rejects.toThrow('REDIRECT /cuenta')
  })

  it('sin sesión no hace nada', async () => {
    getAccount.mockResolvedValue({ signedIn: false })
    await expect(redirectIfSignedIn('/cuenta')).resolves.toBeUndefined()
  })
})

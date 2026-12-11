import { beforeEach, describe, expect, it, vi } from 'vitest'

const { redirect, getAccount } = vi.hoisted(() => ({
  redirect: vi.fn((to: string) => {
    throw new Error(`REDIRECT ${to}`)
  }),
  getAccount: vi.fn(),
}))
vi.mock('next/navigation', () => ({ redirect }))
vi.mock('next/headers', () => ({ headers: async () => new Headers() }))
vi.mock('@/lib/members/account', () => ({ getAccount }))

import { redirectIfSignedIn, requireMember } from '@/lib/members/require-member'

const signedIn = { signedIn: true, name: 'Mariana', email: 'm@x.co' }

beforeEach(() => {
  redirect.mockClear()
  getAccount.mockReset()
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
    getAccount.mockResolvedValue(signedIn)
    await expect(requireMember('/cuenta')).resolves.toBe(signedIn)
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

  it('con sesión y un next malo va a /cuenta', async () => {
    getAccount.mockResolvedValue(signedIn)
    await expect(redirectIfSignedIn('//evil.example')).rejects.toThrow('REDIRECT /cuenta')
  })

  it('sin sesión no hace nada', async () => {
    getAccount.mockResolvedValue({ signedIn: false })
    await expect(redirectIfSignedIn('/cuenta')).resolves.toBeUndefined()
  })
})

import type { ReactNode } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { expect, it, vi } from 'vitest'

import BienvenidaPage from '@/app/(frontend)/cuenta/bienvenida/page'
import { giftStrings } from '@/lib/members/gift'
import { hasSignUpGift } from '@/lib/members/sign-up-gift'

vi.mock('@/lib/members/require-member', () => ({
  requireMember: vi.fn(async () => ({ email: 'ana@example.com', profiles: [] })),
}))
vi.mock('@/lib/members/sign-up-gift', () => ({ hasSignUpGift: vi.fn() }))
vi.mock('@/lib/members/client/character', async (original) => ({
  ...(await original<typeof import('@/lib/members/client/character')>()),
  hasCharacter: () => false,
  signupMethod: () => undefined,
}))
vi.mock('@/components/members/personaje/WelcomeEditor', () => ({
  WelcomeEditor: ({ children }: { children: ReactNode }) => children,
}))
vi.mock('next/headers', () => ({ cookies: vi.fn(async () => ({ get: () => undefined })) }))
vi.mock('@/lib/members/viewer', () => ({ memberDb: vi.fn(async () => ({})) }))

// La bienvenida cuenta el regalo de Navidad solo a la cuenta que lo tiene.
it.each([true, false])('con el regalo: %s', async (gift) => {
  vi.mocked(hasSignUpGift).mockResolvedValue(gift)
  const html = renderToStaticMarkup(await BienvenidaPage({ searchParams: Promise.resolve({}) }))
  expect(html).toContain('<h1')
  expect(html.includes(giftStrings.label)).toBe(gift)
})

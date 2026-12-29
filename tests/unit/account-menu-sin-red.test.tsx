// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { expect, it, vi } from 'vitest'

import { AccountButton } from '@/components/site/AccountButton'
import { accountStrings as s } from '@/components/site/account-strings'

import { accountHost } from './helpers/account-scene'

// El menú baja aparte (peso con sesión): si la red falla justo entonces, el botón lo dice y no se
// queda como abierto.
vi.mock('@/components/site/AccountMenu', () => {
  throw new Error('sin red')
})
vi.mock('@/lib/progress-sync/start', () => ({ startProgressSync: vi.fn() }))
;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

it('sin red al abrir el menú, lo dice y sigue cerrado', async () => {
  const host = accountHost()
  const root = createRoot(host)
  const member = {
    signedIn: true,
    name: 'Mariana',
    avatar: null,
    plan: 'free',
    profiles: [],
  } as const
  await act(async () => root.render(<AccountButton member={{ ...member, profiles: [] }} />))
  const button = host.querySelector<HTMLButtonElement>('.acct-btn')!
  await act(async () => button.click())
  await vi.waitFor(() => expect(document.querySelector('.toast')?.textContent).toBe(s.menuFailed))
  expect(button.getAttribute('aria-expanded')).toBe('false')
  await act(async () => root.unmount())
})

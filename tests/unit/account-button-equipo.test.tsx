// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { AccountButton } from '@/components/site/AccountButton'

// PREM-9: «Mi equipo» es un trozo aparte que solo pide AccountButton con sesión Premium, como la
// isla de misiones hechas: los demás no bajan nada de él.
const startTeam = vi.hoisted(() => vi.fn())
vi.mock('@/components/game/team-island', () => ({ startTeam }))
vi.mock('@/components/game/quest-done-island', () => ({ startQuestDone: vi.fn() }))
vi.mock('@/lib/progress-sync/start', () => ({ startProgressSync: vi.fn() }))
// Los trozos de Premium que esta prueba no mira: sin esto, llegaban al acabar y la rompían.
vi.mock('@/lib/offline/start', () => ({ startOffline: vi.fn() }))
vi.mock('@/components/game/resume-island', () => ({ startResume: vi.fn() }))
;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

const member = (plan: 'free' | 'premium' | 'lapsed') => ({
  signedIn: true as const,
  name: 'Mariana',
  email: 'mariana@ejemplo.test',
  avatar: null,
  premium: plan === 'premium',
  plan,
  profiles: [],
})

let root: Root

async function mount(plan: 'free' | 'premium' | 'lapsed') {
  vi.stubGlobal(
    'fetch',
    vi.fn(() => Promise.resolve(new Response('{}'))),
  )
  const host = document.createElement('div')
  document.body.append(host)
  root = createRoot(host)
  await act(async () => root.render(<AccountButton member={member(plan)} />))
  await act(async () => {})
}

afterEach(async () => {
  await act(async () => root?.unmount())
  vi.unstubAllGlobals()
  startTeam.mockReset()
})

describe('la isla de «Mi equipo»', () => {
  it('con Premium, la arranca', async () => {
    await mount('premium')
    expect(startTeam).toHaveBeenCalledTimes(1)
  })

  it('con cuenta gratis o Premium terminado, no la pide', async () => {
    await mount('free')
    await act(async () => root.unmount())
    await mount('lapsed')
    expect(startTeam).not.toHaveBeenCalled()
  })
})

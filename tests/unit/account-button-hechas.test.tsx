// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { AccountButton } from '@/components/site/AccountButton'

// QUEST-1..3: la isla de «Misiones hechas en toda la web» solo se pide con sesión Premium. Sin
// sesión no hay botón de la cuenta, así que a los visitantes no les llega.
const startQuestDone = vi.hoisted(() => vi.fn())
vi.mock('@/components/game/quest-done-island', () => ({ startQuestDone }))
// «Mi equipo» tiene su propia prueba (account-button-equipo.test.tsx).
vi.mock('@/components/game/team-island', () => ({ startTeam: vi.fn() }))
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

/** Lo que pinta la isla: aquí, el control del final de una guía. */
const GUIDE = '<div class="qd" data-qdone="1976"></div>'

async function mount(plan: 'free' | 'premium' | 'lapsed', page = GUIDE) {
  document.body.innerHTML = page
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
  startQuestDone.mockReset()
})

describe('la isla de misiones hechas', () => {
  it('con Premium, la arranca', async () => {
    await mount('premium')
    expect(startQuestDone).toHaveBeenCalledTimes(1)
  })

  it('con cuenta gratis o Premium terminado, no la pide', async () => {
    await mount('free')
    await act(async () => root.unmount())
    await mount('lapsed')
    expect(startQuestDone).not.toHaveBeenCalled()
  })

  it('en una página sin misiones no la pide, y sí al llegar a una que las tiene', async () => {
    await mount('premium', '<main><ol><li class="ck-q" data-q="1976"></li></ol></main>')
    expect(startQuestDone).not.toHaveBeenCalled()
    document.querySelector('main')!.innerHTML = GUIDE
    await vi.waitFor(() => expect(startQuestDone).toHaveBeenCalledTimes(1))
  })
})

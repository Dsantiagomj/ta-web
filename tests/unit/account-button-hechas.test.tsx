// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { AccountButton } from '@/components/site/AccountButton'

// QUEST-1..3: la isla de «Misiones hechas en toda la web» solo se pide con sesión Premium. Sin
// sesión no hay botón de la cuenta, así que a los visitantes no les llega.
const startQuestDone = vi.hoisted(() => vi.fn())
vi.mock('@/components/game/quest-done-island', () => ({ startQuestDone }))
const startPathProgress = vi.hoisted(() => vi.fn())
vi.mock('@/components/dofus/path-progress', () => ({ startPathProgress }))
// «Mi equipo» tiene su propia prueba (account-button-equipo.test.tsx).
vi.mock('@/components/game/team-island', () => ({ startTeam: vi.fn() }))
vi.mock('@/lib/progress-sync/start', () => ({ startProgressSync: vi.fn() }))
// Los trozos de Premium que esta prueba no mira: sin esto, llegaban al acabar y la rompían.
vi.mock('@/lib/offline/start', () => ({ startOffline: vi.fn() }))
const startResume = vi.hoisted(() => vi.fn())
vi.mock('@/components/game/resume-island', () => ({ startResume }))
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
  // Lo de Premium (premium-start.ts) baja aparte: hasta que arranca, no hay nada que mirar.
  if (plan === 'premium') await vi.waitFor(() => expect(startResume).toHaveBeenCalled())
}

afterEach(async () => {
  await act(async () => root?.unmount())
  vi.unstubAllGlobals()
  startResume.mockReset()
  startQuestDone.mockReset()
  startPathProgress.mockReset()
})

describe('la isla de misiones hechas', () => {
  it('con Premium, la arranca', async () => {
    await mount('premium')
    await vi.waitFor(() => expect(startQuestDone).toHaveBeenCalledTimes(1))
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

describe('la isla de la guía de un Dofus', () => {
  const DOFUS = '<main class="dguide"><div class="dwho"></div></main>'

  it('con Premium, en una guía con misiones que marcar', async () => {
    await mount('premium', DOFUS)
    await vi.waitFor(() => expect(startPathProgress).toHaveBeenCalledTimes(1))
  })

  it('ni en otra página ni sin Premium', async () => {
    await mount('premium')
    await act(async () => root.unmount())
    await mount('free', DOFUS)
    expect(startPathProgress).not.toHaveBeenCalled()
  })
})

// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { AccountButton } from '@/components/site/AccountButton'
import { writeCharacters } from '@/lib/checklists/progress/character'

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

const character = (id: string) => ({ id, name: id, server: null, head: null, readOnly: false })
/** Lo que pinta la isla: aquí, el control del final de una guía. */
const GUIDE = '<div class="qd" data-qdone="1976"></div>'

async function mount(
  plan: 'free' | 'premium' | 'lapsed',
  { page = GUIDE, characters = ['lin', 'kiwi'] } = {},
) {
  document.body.innerHTML = page
  writeCharacters(localStorage, { v: 1, active: 'lin', list: characters.map(character) })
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
  localStorage.clear()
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

  it('con un solo personaje o en una página sin misiones, tampoco', async () => {
    await mount('premium', { characters: ['lin'] })
    await act(async () => root.unmount())
    await mount('premium', { page: '<main></main>' })
    expect(startTeam).not.toHaveBeenCalled()
  })
})

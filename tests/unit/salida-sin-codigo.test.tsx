// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'

import { SessionsCard } from '@/components/members/privacidad/SessionsCard'
import { AccountButton } from '@/components/site/AccountButton'

// Si el código de salir no carga (un despliegue nuevo, la red), se sale igual, pero sin lo que la
// cuenta deja en el navegador: lo borra un módulo que ya está en la página.
vi.mock('@/lib/progress-sync/signout', () => {
  throw new Error('ChunkLoadError')
})
vi.mock('@/lib/progress-sync/start', () => ({ startProgressSync: vi.fn(async () => undefined) }))
const authPost = vi.hoisted(() => vi.fn(async () => ({ ok: true, status: 200 })))
vi.mock('@/lib/members/client/auth-api', () => ({ authPost }))
const forgetThisDevice = vi.hoisted(() => vi.fn(async () => {}))
vi.mock('@/lib/offline/start', () => ({ startOffline: vi.fn(), forgetThisDevice }))
;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

const member = {
  signedIn: true as const,
  name: 'Mariana',
  email: 'mariana@ejemplo.test',
  avatar: null,
  premium: false,
  plan: 'free' as const,
  profiles: [],
} as unknown as Parameters<typeof AccountButton>[0]['member']

// En la web baja al acercarse al botón, antes del clic.
beforeAll(async () => void (await import('@/components/site/AccountMenu')))

describe('salir sin el código de salida', () => {
  let host: HTMLElement
  let root: Root
  const fetcher = vi.fn(async () => new Response('{}'))
  const press = async (label: string) => {
    const button = [...host.querySelectorAll('button')].find((b) => b.textContent === label)!
    await act(async () => button.click())
    await act(async () => new Promise((resolve) => setTimeout(resolve, 20)))
  }

  beforeEach(() => {
    localStorage.setItem('ta-web:resume', '{}')
    vi.stubGlobal('fetch', fetcher)
    vi.stubGlobal('location', { ...window.location, reload: vi.fn(), replace: vi.fn() })
    host = document.createElement('div')
    document.body.append(host)
    root = createRoot(host)
  })
  afterEach(() => {
    act(() => root.unmount())
    host.remove()
    localStorage.clear()
    vi.unstubAllGlobals()
    vi.clearAllMocks()
  })

  const expectForgotten = () => {
    expect(localStorage.getItem('ta-web:resume')).toBeNull()
    expect(forgetThisDevice).toHaveBeenCalledTimes(1)
  }

  it('la cabecera sale sin dejar los rastros', async () => {
    await act(async () => root.render(<AccountButton member={member} />))
    await act(async () =>
      host.querySelector<HTMLButtonElement>('button[aria-haspopup="dialog"]')!.click(),
    )
    await press('Cerrar sesión')
    expect(fetcher).toHaveBeenCalledWith('/api/auth/sign-out', expect.anything())
    expectForgotten()
  })

  it('«Cerrar sesión en todos», también', async () => {
    await act(async () => root.render(<SessionsCard sessions={[]} plan="premium" limit={2} />))
    await press('Cerrar sesión en todos')
    await press('Cerrar todas las sesiones')
    expect(authPost).toHaveBeenCalledWith('/revoke-sessions', {})
    expectForgotten()
  })
})

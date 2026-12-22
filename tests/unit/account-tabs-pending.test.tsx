// @vitest-environment happy-dom
import { act, type ReactNode } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { AccountTabsFrame } from '@/components/members/AccountTabsFrame'

// SA-08: al cambiar de pestaña de /cuenta, el panel pasa a su esqueleto mientras llega la
// pestaña nueva. Lo hace el cliente con el estado del enlace, no un loading.tsx: un límite de
// Suspense en el servidor convertiría la redirección a /entrar (307) en un 200.

const linkStatus = vi.hoisted(() => ({ pendingHref: null as string | null }))

vi.mock('next/navigation', () => ({ usePathname: () => '/cuenta' }))
vi.mock('next/link', async () => {
  const { createContext, useContext } = await import('react')
  const Href = createContext('')
  return {
    default: ({ href, children, ...rest }: { href: string; children: ReactNode }) => (
      <Href.Provider value={href}>
        <a href={href} {...rest}>
          {children}
        </a>
      </Href.Provider>
    ),
    useLinkStatus: () => ({ pending: useContext(Href) === linkStatus.pendingHref }),
  }
})

let host: HTMLDivElement
let root: Root

beforeEach(() => {
  linkStatus.pendingHref = null
  host = document.createElement('div')
  document.body.append(host)
  root = createRoot(host)
})

afterEach(() => {
  act(() => root.unmount())
  host.remove()
})

const render = () =>
  act(() =>
    root.render(
      <AccountTabsFrame>
        <p id="panel">Perfil</p>
      </AccountTabsFrame>,
    ),
  )

describe('el panel de las pestañas de /cuenta', () => {
  it('en el servidor pinta la pestaña, sin esqueleto ni límite de carga', () => {
    const html = renderToStaticMarkup(
      <AccountTabsFrame>
        <p id="panel">Perfil</p>
      </AccountTabsFrame>,
    )
    expect(html).toContain('<p id="panel">Perfil</p>')
    expect(html).not.toContain('aria-busy')
    expect(html).toContain('aria-current="page"')
  })

  it('mientras una pestaña está pendiente pinta el esqueleto, y al llegar vuelve el panel', () => {
    render()
    expect(host.querySelector('#panel')).not.toBeNull()

    linkStatus.pendingHref = '/cuenta/personaje'
    render()
    expect(host.querySelector('#panel')).toBeNull()
    expect(host.querySelector('[aria-busy="true"]')?.textContent).toContain('Cargando…')

    linkStatus.pendingHref = null
    render()
    expect(host.querySelector('#panel')).not.toBeNull()
    expect(host.querySelector('[aria-busy]')).toBeNull()
  })
})

// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { AccountButton } from '@/components/site/AccountButton'

// AUTH-10. El botón de cuenta de la cabecera (DESIGN.md, Header account button). El servidor
// lo pinta siempre como «Entrar» (la página es la misma para todos); al cargar, la isla pide
// /api/me y, si hay sesión, lo cambia por el avatar con su menú.
;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

const member = (overrides: Record<string, unknown> = {}) => ({
  signedIn: true,
  name: 'Mariana',
  email: 'mariana@ejemplo.test',
  avatar: null,
  premium: false,
  plan: 'free',
  profiles: [],
  ...overrides,
})

const json = (body: unknown, status = 200) =>
  Promise.resolve(new Response(JSON.stringify(body), { status }))

let root: Root
let host: HTMLElement

async function mount(answer: () => Promise<Response>) {
  const fetch = vi.fn(answer)
  vi.stubGlobal('fetch', fetch)
  host = document.createElement('div')
  document.body.append(host)
  root = createRoot(host)
  await act(async () => root.render(<AccountButton />))
  // La respuesta de /api/me y el render que provoca.
  await act(async () => {})
  return fetch
}

const trigger = () => host.querySelector<HTMLButtonElement>('button[aria-haspopup="menu"]')
const menu = () => host.querySelector<HTMLElement>('[role="menu"]')

beforeEach(() => {
  document.body.innerHTML = ''
})

afterEach(async () => {
  await act(async () => root?.unmount())
  vi.unstubAllGlobals()
})

describe('AccountButton', () => {
  it('el HTML del servidor es «Entrar» hacia /entrar, sin datos de nadie', () => {
    const html = renderToStaticMarkup(<AccountButton />)
    expect(html).toContain('href="/entrar"')
    expect(html).toContain('Entrar')
  })

  it('pide /api/me una vez, sin caché y con sus cookies', async () => {
    const fetch = await mount(() => json({ signedIn: false }))
    expect(fetch).toHaveBeenCalledTimes(1)
    expect(fetch).toHaveBeenCalledWith('/api/me', { cache: 'no-store', credentials: 'same-origin' })
  })

  it('sin sesión se queda en «Entrar»', async () => {
    await mount(() => json({ signedIn: false }))
    expect(host.querySelector('a[href="/entrar"]')?.textContent).toBe('Entrar')
    expect(trigger()).toBeNull()
  })

  it('si /api/me falla o no responde JSON, se queda en «Entrar»', async () => {
    await mount(() => json({}, 500))
    expect(host.querySelector('a[href="/entrar"]')).not.toBeNull()
    await act(async () => root.unmount())
    await mount(() => Promise.reject(new Error('sin red')))
    expect(host.querySelector('a[href="/entrar"]')).not.toBeNull()
  })

  it('con sesión enseña el avatar con su nombre accesible, y «, Premium» si lo es', async () => {
    await mount(() => json(member()))
    expect(host.querySelector('a[href="/entrar"]')).toBeNull()
    expect(trigger()?.getAttribute('aria-label')).toBe('Tu cuenta: Mariana')
    expect(trigger()?.getAttribute('aria-expanded')).toBe('false')
    await act(async () => root.unmount())
    await mount(() => json(member({ premium: true, plan: 'premium' })))
    expect(trigger()?.getAttribute('aria-label')).toBe('Tu cuenta: Mariana, Premium')
  })

  it('el menú: identidad, plan y enlaces según el plan; Escape lo cierra y devuelve el foco', async () => {
    await mount(() => json(member()))
    await act(async () => trigger()!.click())
    expect(trigger()?.getAttribute('aria-expanded')).toBe('true')
    const open = menu()!
    expect(open.textContent).toContain('Mariana')
    expect(open.textContent).toContain('mariana@ejemplo.test')
    expect(open.textContent).toContain('Cuenta gratis')
    const links = [...open.querySelectorAll('a')].map((a) => [
      a.textContent,
      a.getAttribute('href'),
    ])
    expect(links).toEqual([
      ['Perfil', '/cuenta/perfil'],
      ['Personajes', '/cuenta/personajes'],
      ['Suscripción', '/cuenta/suscripcion'],
      ['Hazte Premium', '/premium'],
    ])

    await act(async () => {
      open.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
    })
    expect(menu()).toBeNull()
    expect(document.activeElement).toBe(trigger())
  })

  it('Premium no ofrece hacerse Premium; un Premium terminado ofrece volver', async () => {
    await mount(() => json(member({ premium: true, plan: 'premium' })))
    await act(async () => trigger()!.click())
    expect(menu()!.textContent).toContain('Premium')
    expect(menu()!.querySelector('a[href="/premium"]')).toBeNull()
    await act(async () => root.unmount())

    await mount(() => json(member({ plan: 'lapsed' })))
    await act(async () => trigger()!.click())
    expect(menu()!.textContent).toContain('Premium terminado')
    expect(menu()!.querySelector('a[href="/premium"]')?.textContent).toBe('Volver a Premium')
  })

  it('un clic fuera cierra el menú', async () => {
    await mount(() => json(member()))
    await act(async () => trigger()!.click())
    await act(async () => {
      document.body.dispatchEvent(new MouseEvent('pointerdown', { bubbles: true }))
    })
    expect(menu()).toBeNull()
  })

  it('«Cerrar sesión» llama a Better Auth y vuelve a cargar la página', async () => {
    const fetch = await mount(() => json(member()))
    const reload = vi.fn()
    vi.stubGlobal('location', { ...window.location, reload })
    fetch.mockImplementation(() => json({ success: true }))
    await act(async () => trigger()!.click())
    const signOut = [...menu()!.querySelectorAll('button')].find(
      (button) => button.textContent === 'Cerrar sesión',
    )!
    await act(async () => signOut.click())

    expect(fetch).toHaveBeenLastCalledWith('/api/auth/sign-out', {
      method: 'POST',
      credentials: 'same-origin',
    })
    expect(reload).toHaveBeenCalledTimes(1)
  })
})

// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { AccountButton } from '@/components/site/AccountButton'

// La sincronización del progreso (PROG-5) se carga con import() al montarse el botón; aquí se
// vigila que se pida, sin que corra de verdad.
const startProgressSync = vi.hoisted(() => vi.fn())
vi.mock('@/lib/progress-sync/start', () => ({ startProgressSync }))
// PROG-7: lo que corre antes de salir (enviar y borrar el progreso del navegador).
const beforeSignOut = vi.hoisted(() => vi.fn())
vi.mock('@/lib/progress-sync/signout', () => ({ beforeSignOut }))

// AUTH-10, OPS-3. El botón de cuenta de la cabecera (DESIGN.md, Header account button): el
// avatar con su menú. `AccountSlot` (account-slot.test.tsx) pide /api/me y solo baja este botón
// con sesión, pasándole la cuenta; aquí no hay `fetch` de la cuenta.
;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

const member = (overrides: Record<string, unknown> = {}) => ({
  signedIn: true as const,
  name: 'Mariana',
  email: 'mariana@ejemplo.test',
  avatar: null,
  premium: false,
  plan: 'free' as 'free' | 'premium' | 'lapsed',
  profiles: [],
  ...overrides,
})

let root: Root
let host: HTMLElement

async function mount(account: ReturnType<typeof member>) {
  const fetch = vi.fn(() => Promise.resolve(new Response('{}')))
  vi.stubGlobal('fetch', fetch)
  host = document.createElement('div')
  document.body.append(host)
  root = createRoot(host)
  await act(async () => root.render(<AccountButton member={account} />))
  return fetch
}

const trigger = () => host.querySelector<HTMLButtonElement>('button[aria-haspopup="menu"]')
const menu = () => host.querySelector<HTMLElement>('[role="menu"]')

beforeEach(() => {
  document.body.innerHTML = ''
  startProgressSync.mockClear()
  startProgressSync.mockReset()
  beforeSignOut.mockReset().mockResolvedValue(true)
})

afterEach(async () => {
  await act(async () => root?.unmount())
  vi.unstubAllGlobals()
})

describe('AccountButton', () => {
  it('no pide nada al montarse: la cuenta le llega ya hecha', async () => {
    const fetch = await mount(member())
    expect(fetch).not.toHaveBeenCalled()
    expect(host.querySelector('a[href="/entrar"]')).toBeNull()
  })

  it('al montarse arranca la sincronización del progreso con la cuenta que recibe', async () => {
    const account = member({ profiles: [{ id: 'p1', isDefault: true }] })
    await mount(account)
    await act(async () => {})
    expect(startProgressSync).toHaveBeenCalledTimes(1)
    expect(startProgressSync.mock.calls[0]![0]).toMatchObject({ signedIn: true, name: 'Mariana' })
  })

  it('con sesión enseña el avatar con su nombre accesible, y «, Premium» si lo es', async () => {
    await mount(member())
    expect(host.querySelector('a[href="/entrar"]')).toBeNull()
    expect(trigger()?.getAttribute('aria-label')).toBe('Tu cuenta: Mariana')
    expect(trigger()?.getAttribute('aria-expanded')).toBe('false')
    await act(async () => root.unmount())
    await mount(member({ premium: true, plan: 'premium' }))
    expect(trigger()?.getAttribute('aria-label')).toBe('Tu cuenta: Mariana, Premium')
  })

  it('el menú: identidad, plan y enlaces según el plan; Escape lo cierra y devuelve el foco', async () => {
    await mount(member())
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
    await mount(member({ premium: true, plan: 'premium' }))
    await act(async () => trigger()!.click())
    expect(menu()!.textContent).toContain('Premium')
    expect(menu()!.querySelector('a[href="/premium"]')).toBeNull()
    await act(async () => root.unmount())

    await mount(member({ plan: 'lapsed' }))
    await act(async () => trigger()!.click())
    expect(menu()!.textContent).toContain('Premium terminado')
    expect(menu()!.querySelector('a[href="/premium"]')?.textContent).toBe('Volver a Premium')
  })

  it('un clic fuera cierra el menú', async () => {
    await mount(member())
    await act(async () => trigger()!.click())
    await act(async () => {
      document.body.dispatchEvent(new MouseEvent('pointerdown', { bubbles: true }))
    })
    expect(menu()).toBeNull()
  })

  it('«Cerrar sesión» llama a Better Auth y vuelve a cargar la página', async () => {
    const fetch = await mount(member())
    const reload = vi.fn()
    vi.stubGlobal('location', { ...window.location, reload })
    fetch.mockImplementation(() => Promise.resolve(new Response('{}')))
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

  it('«Cerrar sesión» primero envía y borra el progreso, luego sale y recarga, en ese orden', async () => {
    const fetch = await mount(member())
    const order: string[] = []
    const reload = vi.fn(() => void order.push('recarga'))
    vi.stubGlobal('location', { ...window.location, reload })
    beforeSignOut.mockImplementation(async () => {
      order.push('antes de salir')
      return true
    })
    fetch.mockImplementation(async () => {
      order.push('sale')
      return new Response('{}')
    })
    await act(async () => trigger()!.click())
    const signOut = [...menu()!.querySelectorAll('button')].find(
      (button) => button.textContent === 'Cerrar sesión',
    )!
    await act(async () => signOut.click())
    expect(order).toEqual(['antes de salir', 'sale', 'recarga'])
  })

  it('si no se pudo enviar el progreso, no sale ni recarga y lo dice', async () => {
    const fetch = await mount(member())
    const reload = vi.fn()
    vi.stubGlobal('location', { ...window.location, reload })
    beforeSignOut.mockResolvedValue(false)
    await act(async () => trigger()!.click())
    fetch.mockClear()
    const signOut = [...menu()!.querySelectorAll('button')].find(
      (button) => button.textContent === 'Cerrar sesión',
    )!
    await act(async () => signOut.click())
    expect(fetch).not.toHaveBeenCalled()
    expect(reload).not.toHaveBeenCalled()
    expect(menu()!.querySelector('[role="status"]')?.textContent).toContain(
      'No pudimos guardar tu progreso',
    )
  })

  describe('con progreso fuera de la cuenta', () => {
    type Choice = 'import' | 'discard' | 'cancel'
    // Hace de `beforeSignOut` con `leftOut`: pregunta con lo que le da el botón y devuelve su respuesta.
    const asking = () =>
      beforeSignOut.mockImplementation(async (deps: { ask: () => Promise<Choice> }) => {
        const choice = await deps.ask()
        return choice === 'cancel' ? 'cancelled' : true
      })
    const press = (label: string) =>
      [...document.querySelectorAll('button')].find((b) => b.textContent === label)!

    async function startSignOut() {
      const fetch = await mount(member())
      const reload = vi.fn()
      vi.stubGlobal('location', { ...window.location, reload })
      await act(async () => trigger()!.click())
      fetch.mockClear()
      await act(async () => press('Cerrar sesión').click())
      // La pregunta se baja con import(): se espera a que aparezca.
      await vi.waitFor(() => expect(document.querySelector('dialog')).not.toBeNull())
      return { fetch, reload }
    }

    it('enseña la pregunta con sus tres acciones antes de salir', async () => {
      asking()
      const { fetch } = await startSignOut()
      const dialog = document.querySelector('dialog')!
      expect(dialog.textContent).toContain('Tienes progreso que no está en tu cuenta')
      expect([...dialog.querySelectorAll('button')].map((b) => b.textContent)).toEqual([
        'Cancelar',
        'Salir y borrarlo',
        'Importarlo y salir',
      ])
      expect(fetch).not.toHaveBeenCalled()
    })

    it.each([
      ['Importarlo y salir', 'import'],
      ['Salir y borrarlo', 'discard'],
    ])('«%s» cierra la pregunta, sale y recarga', async (label, choice) => {
      asking()
      const { fetch, reload } = await startSignOut()
      await act(async () => press(label).click())
      expect(beforeSignOut).toHaveBeenCalledTimes(1)
      expect(document.querySelector('dialog')).toBeNull()
      expect(fetch).toHaveBeenCalledWith('/api/auth/sign-out', expect.anything())
      expect(reload).toHaveBeenCalledTimes(1)
      expect(choice).toBeTruthy()
    })

    it('«Cancelar» cierra la pregunta y no sale ni recarga ni dice que falló', async () => {
      asking()
      const { fetch, reload } = await startSignOut()
      await act(async () => press('Cancelar').click())
      expect(document.querySelector('dialog')).toBeNull()
      expect(fetch).not.toHaveBeenCalled()
      expect(reload).not.toHaveBeenCalled()
      expect(menu()!.querySelector('[role="status"]')).toBeNull()
    })

    it('«Importarlo y salir» con el envío fallido no sale y lo dice', async () => {
      beforeSignOut.mockImplementation(async (deps: { ask: () => Promise<Choice> }) => {
        await deps.ask()
        return false
      })
      const { fetch, reload } = await startSignOut()
      await act(async () => press('Importarlo y salir').click())
      expect(fetch).not.toHaveBeenCalled()
      expect(reload).not.toHaveBeenCalled()
      expect(menu()!.querySelector('[role="status"]')?.textContent).toContain(
        'No pudimos guardar tu progreso',
      )
    })
  })
})

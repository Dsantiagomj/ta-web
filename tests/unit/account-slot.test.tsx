// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { AccountSlot } from '@/components/site/AccountSlot'
import { SHARED_ME_KEY, accountChanged } from '@/lib/site/me'

// OPS-3. El hueco del botón de cuenta en la cabecera. Es el único que pide /api/me (una vez,
// con `fetch` sin cliente de Better Auth) y solo si hay sesión baja el trozo de AccountButton,
// pasándole la cuenta: quien no ha entrado nunca descarga ese trozo, en ningún modo.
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

// La importación del botón: se cuenta cuántas veces se pide el módulo.
const loaded = vi.hoisted(() => ({ count: 0 }))
vi.mock('@/components/site/AccountButton', async (importOriginal) => {
  loaded.count += 1
  return importOriginal()
})

// PREM-14: sin sesión, las copias sin conexión que quedaran en el dispositivo se borran.
const forgetThisDevice = vi.hoisted(() => vi.fn(async () => {}))
vi.mock('@/lib/offline/start', () => ({ forgetThisDevice, startOffline: vi.fn() }))

let root: Root
let host: HTMLElement

async function mount(mode: 'beta' | 'on', answer: () => Promise<Response>) {
  const fetch = vi.fn(answer)
  vi.stubGlobal('fetch', fetch)
  host = document.createElement('div')
  document.body.append(host)
  root = createRoot(host)
  await act(async () => root.render(<AccountSlot mode={mode} />))
  // La respuesta de /api/me, la importación del botón y el render que provocan.
  // La importación del botón tarda más con toda la suite en marcha: se espera a que termine.
  await act(async () => {
    await vi.waitFor(() => expect(fetch).toHaveBeenCalled())
    await new Promise((resolve) => setTimeout(resolve, 150))
  })
  return fetch
}

const trigger = () => host.querySelector<HTMLButtonElement>('button[aria-haspopup="dialog"]')
const signIn = () => host.querySelector('a[href="/entrar"]')

// Cada prueba es una carga de página: sin respuesta guardada y, salvo que diga otra cosa, con el
// indicio de sesión (`ta-member`, src/lib/site/session-hint.ts), sin el que no se pregunta.
const newPage = () => {
  delete (window as unknown as Record<string, unknown>)[SHARED_ME_KEY]
}
const HINT_COOKIES = ['ta-member', 'ta-last-method']

beforeEach(() => {
  document.body.innerHTML = ''
  loaded.count = 0
  newPage()
  document.cookie = 'ta-member=1; Path=/'
})

afterEach(async () => {
  await act(async () => root?.unmount())
  vi.unstubAllGlobals()
  for (const name of HINT_COOKIES)
    document.cookie = `${name}=; Path=/; Expires=Thu, 01 Jan 1970 00:00:00 GMT`
})

describe('AccountSlot', () => {
  it('el HTML del servidor: «Entrar» encendido para todos, nada en la beta', () => {
    expect(renderToStaticMarkup(<AccountSlot mode="on" />)).toContain('href="/entrar"')
    expect(renderToStaticMarkup(<AccountSlot mode="beta" />)).toBe('')
  })

  // Con el indicio, el <head> marca data-member (mode-script.ts) y el CSS esconde «Entrar».
  it('si la cuenta no responde o ya no hay sesión, «Entrar» vuelve', async () => {
    const html = document.documentElement
    for (const answer of [() => json({}, 500), () => json({ signedIn: false })]) {
      newPage()
      html.setAttribute('data-member', '')
      await mount('on', answer)
      await vi.waitFor(() => expect(html.hasAttribute('data-member')).toBe(false))
      expect(signIn()).not.toBeNull()
      await act(async () => root.unmount())
    }
  })

  it('pide /api/me una vez, sin caché y con sus cookies', async () => {
    const fetch = await mount('on', () => json({ signedIn: false }))
    expect(fetch).toHaveBeenCalledTimes(1)
    expect(fetch).toHaveBeenCalledWith('/api/me', { cache: 'no-store', credentials: 'same-origin' })
  })

  it('sin sesión, encendido para todos: «Entrar» y no baja el botón', async () => {
    await mount('on', () => json({ signedIn: false }))
    expect(signIn()?.textContent).toBe('Entrar')
    expect(trigger()).toBeNull()
    expect(loaded.count).toBe(0)
  })

  it('sin sesión, en la beta: nada en pantalla y no baja el botón', async () => {
    await mount('beta', () => json({ signedIn: false }))
    expect(host.innerHTML).toBe('')
    expect(loaded.count).toBe(0)
  })

  it('sin el indicio de sesión no pide nada: queda «Entrar», y en la beta nada', async () => {
    document.cookie = 'ta-member=; Path=/; Expires=Thu, 01 Jan 1970 00:00:00 GMT'
    for (const mode of ['on', 'beta'] as const) {
      newPage()
      const fetch = vi.fn(() => json(member()))
      vi.stubGlobal('fetch', fetch)
      host = document.createElement('div')
      document.body.append(host)
      root = createRoot(host)
      await act(async () => root.render(<AccountSlot mode={mode} />))
      await act(async () => {
        await new Promise((resolve) => setTimeout(resolve, 50))
      })
      expect(fetch).not.toHaveBeenCalled()
      expect(signIn() !== null).toBe(mode === 'on')
      expect(trigger()).toBeNull()
      await act(async () => root.unmount())
    }
    expect(loaded.count).toBe(0)
  })

  it('si /api/me falla o no responde JSON, no cambia nada y no baja el botón', async () => {
    await mount('on', () => json({}, 500))
    expect(signIn()).not.toBeNull()
    await act(async () => root.unmount())
    newPage()
    await mount('beta', () => Promise.reject(new Error('sin red')))
    expect(host.innerHTML).toBe('')
    expect(loaded.count).toBe(0)
  })

  it(
    'con sesión baja el botón con la cuenta, sin pedir /api/me otra vez',
    { timeout: 30_000 },
    async () => {
      const fetch = await mount('on', () => json(member()))
      // Con toda la suite en marcha la importación del botón puede llegar tarde. Cada intento
      // vacía lo pendiente con su propio act(): dentro de uno solo, React no pinta el botón
      // hasta que termina, y la espera no lo vería nunca.
      await vi.waitFor(
        async () => {
          await act(async () => {})
          expect(trigger()).not.toBeNull()
        },
        { timeout: 25_000 },
      )
      expect(loaded.count).toBe(1)
      // El botón también sincroniza el progreso con `fetch`: solo cuentan las de /api/me.
      expect(fetch.mock.calls.filter((call) => (call as unknown[])[0] === '/api/me')).toHaveLength(
        1,
      )
      expect(signIn()).toBeNull()
      expect(trigger()?.getAttribute('aria-label')).toBe('Tu cuenta: Mariana')
    },
  )

  it('cuando /cuenta avisa que la cuenta cambió, vuelve a pedir /api/me y pinta la imagen nueva', async () => {
    let avatar: string | null = null
    const fetch = await mount('on', () => json(member({ avatar })))
    expect(host.querySelector('img')).toBeNull()

    avatar = '/api/cuenta/avatar?v=nueva'
    await act(async () => {
      accountChanged()
      // El botón también sincroniza el progreso con `fetch`: solo cuentan las de /api/me.
      const meCalls = () =>
        fetch.mock.calls.filter((call) => (call as unknown[])[0] === '/api/me').length
      await vi.waitFor(() => expect(meCalls()).toBe(2))
      await new Promise((resolve) => setTimeout(resolve, 50))
    })
    expect(host.querySelector('img')?.getAttribute('src')).toBe('/api/cuenta/avatar?v=nueva')
  })

  it('con sesión, en la beta también sale el botón', async () => {
    await mount('beta', () => json(member()))
    expect(trigger()?.getAttribute('aria-label')).toBe('Tu cuenta: Mariana')
  })

  it('con anuncios usa la petición a /api/me que ya hizo el <head>, una sola vez', async () => {
    const shared = window as unknown as Record<string, unknown>
    shared[SHARED_ME_KEY] = Promise.resolve(member())
    const fetch = vi.fn(() => json(member({ avatar: '/api/cuenta/avatar?v=nueva' })))
    vi.stubGlobal('fetch', fetch)
    host = document.createElement('div')
    document.body.append(host)
    root = createRoot(host)
    await act(async () => root.render(<AccountSlot mode="on" />))
    await act(async () => {
      await vi.waitFor(() => expect(trigger()).not.toBeNull())
    })
    const meCalls = () =>
      fetch.mock.calls.filter((call) => (call as unknown[])[0] === '/api/me').length
    expect(meCalls()).toBe(0)
    expect(trigger()?.getAttribute('aria-label')).toBe('Tu cuenta: Mariana')

    // Un cambio de cuenta ya no reutiliza la del <head>: pide la cuenta nueva.
    await act(async () => {
      accountChanged()
      await vi.waitFor(() => expect(meCalls()).toBe(1))
      await new Promise((resolve) => setTimeout(resolve, 50))
    })
    expect(host.querySelector('img')?.getAttribute('src')).toBe('/api/cuenta/avatar?v=nueva')
  })

  it('un miembro de antes del indicio (solo ta-last-method) ve su botón', async () => {
    document.cookie = 'ta-member=; Path=/; Expires=Thu, 01 Jan 1970 00:00:00 GMT'
    document.cookie = 'ta-last-method=google; Path=/'
    await mount('on', () => json(member()))
    await vi.waitFor(() => expect(trigger()).not.toBeNull())
  })

  it('una respuesta con sesión pero de forma rara no pinta el botón', async () => {
    await mount('on', () => json({ signedIn: true, name: 7 }))
    expect(trigger()).toBeNull()
    expect(signIn()).not.toBeNull()
  })

  describe('los temas de Premium (Bonta, Brâkmar y Ocre)', () => {
    const html = document.documentElement
    const cookie = (name: string) =>
      new RegExp(`(?:^|; )${name}=([^;]*)`).exec(document.cookie)?.[1]
    const clearCookies = () => {
      for (const name of ['ta-theme', 'ta-premium'])
        document.cookie = `${name}=; Path=/; Expires=Thu, 01 Jan 1970 00:00:00 GMT`
    }

    beforeEach(() => {
      clearCookies()
      html.setAttribute('data-theme', 'amakna')
      html.removeAttribute('data-premium')
    })
    afterEach(() => {
      clearCookies()
      html.setAttribute('data-theme', 'amakna')
      html.removeAttribute('data-premium')
    })

    it('un miembro Premium ve el tema que eligió, y queda la pista para el <head>', async () => {
      document.cookie = 'ta-theme=bonta; Path=/'
      await mount('on', () => json(member({ premium: true, plan: 'premium' })))
      expect(html.getAttribute('data-theme')).toBe('bonta')
      expect(html.hasAttribute('data-premium')).toBe(true)
      expect(cookie('ta-premium')).toBe('1')
    })

    it('sin Premium se quita el tema de Premium y la pista, pero la elección se guarda', async () => {
      // Lo que dejó el script del <head> con una pista vieja (o escrita a mano).
      document.cookie = 'ta-theme=ocre; Path=/'
      document.cookie = 'ta-premium=1; Path=/'
      html.setAttribute('data-theme', 'ocre')
      html.setAttribute('data-premium', '')
      await mount('on', () => json(member({ premium: false, plan: 'lapsed' })))
      expect(html.getAttribute('data-theme')).toBe('amakna')
      expect(html.hasAttribute('data-premium')).toBe(false)
      expect(cookie('ta-premium')).toBeUndefined()
      expect(cookie('ta-theme')).toBe('ocre')
    })

    it('sin sesión tampoco hay tema de Premium', async () => {
      document.cookie = 'ta-theme=brakmar; Path=/'
      document.cookie = 'ta-premium=1; Path=/'
      html.setAttribute('data-theme', 'brakmar')
      await mount('on', () => json({ signedIn: false }))
      expect(html.getAttribute('data-theme')).toBe('amakna')
      expect(cookie('ta-premium')).toBeUndefined()
    })

    it('un tema gratis no cambia, se tenga Premium o no', async () => {
      document.cookie = 'ta-theme=arcano; Path=/'
      html.setAttribute('data-theme', 'arcano')
      await mount('on', () => json(member()))
      expect(html.getAttribute('data-theme')).toBe('arcano')
    })

    it('si /api/me falla no se sabe nada: no toca el tema ni la pista', async () => {
      document.cookie = 'ta-theme=bonta; Path=/'
      document.cookie = 'ta-premium=1; Path=/'
      html.setAttribute('data-theme', 'bonta')
      await mount('on', () => json({}, 500))
      expect(html.getAttribute('data-theme')).toBe('bonta')
      expect(cookie('ta-premium')).toBe('1')
    })
  })

  // Al final: baja el trozo del botón, y las pruebas de arriba cuentan su primera importación.
  it('sin sesión borra las copias sin conexión que quedaran; con un fallo de red, no', async () => {
    forgetThisDevice.mockClear()
    localStorage.setItem('ta-web:offline', '{"on":true,"guides":{}}')
    try {
      await mount('on', () => Promise.reject(new TypeError('Failed to fetch')))
      await act(async () => root.unmount())
      newPage()
      await mount('on', () => json({}, 500))
      await act(async () => root.unmount())
      newPage()
      expect(forgetThisDevice).not.toHaveBeenCalled()

      await mount('on', () => json({ signedIn: false }))
      await vi.waitFor(() => expect(forgetThisDevice).toHaveBeenCalledTimes(1))
      // El trozo del botón sirve para borrarlas; el botón no se pinta.
      expect(trigger()).toBeNull()
      expect(signIn()).not.toBeNull()
    } finally {
      localStorage.removeItem('ta-web:offline')
    }
    forgetThisDevice.mockClear()
    await act(async () => root.unmount())
    newPage()
    await mount('on', () => json({ signedIn: false }))
    expect(forgetThisDevice).not.toHaveBeenCalled()
  })
})

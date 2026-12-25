// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'

import { markRead } from '@/components/board/news'
import { AccountButton } from '@/components/site/AccountButton'

// La sincronización del progreso (PROG-5) se carga con import() al montarse el botón; aquí se
// vigila que se pida, sin que corra de verdad.
const startProgressSync = vi.hoisted(() => vi.fn())
vi.mock('@/lib/progress-sync/start', () => ({ startProgressSync }))
// Los trozos de Premium que esta prueba no mira: sin esto, llegaban al acabar y la rompían.
vi.mock('@/components/game/team-island', () => ({ startTeam: vi.fn() }))
vi.mock('@/components/game/quest-done-island', () => ({ startQuestDone: vi.fn() }))
// PROG-7: lo que corre antes de salir (enviar y borrar el progreso del navegador).
const beforeSignOut = vi.hoisted(() => vi.fn())
vi.mock('@/lib/progress-sync/signout', () => ({ beforeSignOut }))
// PREM-14: las guías sin conexión arrancan con Premium y se borran del dispositivo al salir.
const startOffline = vi.hoisted(() => vi.fn())
vi.mock('@/lib/offline/start', () => ({ startOffline }))
// «Guardar» en la cabecera de la guía: su trozo baja solo si la página tiene el hueco.
const SaveGuidePortal = vi.hoisted(() =>
  vi.fn(({ plan }: { slot: HTMLElement; plan: unknown }) => <i data-save-portal={String(plan)} />),
)
vi.mock('@/components/offline/SaveGuide', () => ({ SaveGuidePortal }))
// El tablero (C1): el botón de cada paso y de cada guía, solo con el tablero encendido.
const BoardSlots = vi.hoisted(() =>
  vi.fn(({ premium }: { premium: boolean }) => <i data-board={String(premium)} />),
)
vi.mock('@/components/board/BoardSlots', () => ({ BoardSlots }))
const ReplyNotice = vi.hoisted(() =>
  vi.fn(({ latest, added }: { latest?: { id: string }; added?: { id: string } }) => (
    <i data-reply={(added ?? latest)?.id} />
  )),
)
vi.mock('@/components/board/ReplyNotice', () => ({ ReplyNotice }))
// El tablero en vivo: su trozo baja solo si el servidor avisa (board-live.test.tsx).
const startBoardLive = vi.hoisted(() => vi.fn())
vi.mock('@/components/board/live', async (original) => ({
  ...(await original<typeof import('@/components/board/live')>()),
  startBoardLive,
}))
// Los intercambios de almas (C2): «Cambiar almas» en la lista del Ocre, su aviso y su vivo.
const TradeSlot = vi.hoisted(() =>
  vi.fn(({ premium }: { slot: HTMLElement; premium: boolean }) => (
    <i data-trade-slot={String(premium)} />
  )),
)
vi.mock('@/components/trades/TradeSlot', () => ({ TradeSlot }))
const TradeNotice = vi.hoisted(() =>
  vi.fn(({ latest }: { latest: { id: string } }) => <i data-traded={latest.id} />),
)
vi.mock('@/components/trades/TradeNotice', () => ({ TradeNotice }))
const startTradesLive = vi.hoisted(() => vi.fn())
vi.mock('@/components/trades/live', () => ({ startTradesLive }))
// PREM-8: la isla que apunta lo último que tocó el personaje solo baja con Premium.
const startResume = vi.hoisted(() => vi.fn())
vi.mock('@/components/game/resume-island', () => ({ startResume }))
// `next/link` como en el navegador: cancela el clic y navega dentro de la app (push), sin
// recargar el documento. Así se ve qué enlaces del menú navegan con el documento entero.
const push = vi.hoisted(() => vi.fn())
vi.mock('next/link', () => ({
  default: ({ href, children, prefetch: _prefetch, ...props }: Record<string, unknown>) => (
    <a
      {...props}
      href={href as string}
      onClick={(event) => {
        event.preventDefault()
        push(href)
      }}
    >
      {children as React.ReactNode}
    </a>
  ),
}))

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

const trigger = () => host.querySelector<HTMLButtonElement>('button[aria-haspopup="dialog"]')
const menu = () => host.querySelector<HTMLElement>('.acct-menu')
const links = () =>
  [...menu()!.querySelectorAll('a')].map((a) => [a.textContent, a.getAttribute('href')])

// El personaje principal de la cuenta, tal como lo manda /api/me.
const kiwi = {
  id: 'p1',
  name: 'Kiwi',
  isDefault: true,
  breedId: 9,
  gender: 'm',
  server: 'Draconiros',
}

beforeEach(() => {
  document.body.innerHTML = ''
  startProgressSync.mockClear()
  BoardSlots.mockClear()
  ReplyNotice.mockClear()
  startProgressSync.mockReset()
  beforeSignOut.mockReset().mockResolvedValue(true)
})

afterEach(async () => {
  await act(async () => root?.unmount())
  vi.unstubAllGlobals()
})

// En la web baja al acercarse al botón, antes del clic.
beforeAll(async () => void (await import('@/components/site/AccountMenu')))

it('deja la región del aviso en la página sin abrir el menú, para que se anuncie el primero', async () => {
  await mount(member())
  expect(menu()).toBeNull()
  const region = document.querySelector('.toast[role="status"]')
  expect(region?.textContent).toBe('')
})

describe('AccountButton', () => {
  it('no pide nada al montarse: la cuenta le llega ya hecha', async () => {
    const fetch = await mount(member())
    expect(fetch).not.toHaveBeenCalled()
    expect(host.querySelector('a[href="/entrar"]')).toBeNull()
  })

  it('en una guía (con el hueco de «Guardar») pinta el botón con el plan; fuera de ella no lo baja', async () => {
    await mount(member())
    await act(async () => {})
    expect(SaveGuidePortal).not.toHaveBeenCalled()
    await act(async () => root.unmount())

    const slot = document.createElement('span')
    slot.dataset.saveGuide = '7'
    document.body.append(slot)
    await mount(member({ plan: 'premium' }))
    await act(async () => {})
    expect(SaveGuidePortal).toHaveBeenCalled()
    expect(SaveGuidePortal.mock.lastCall![0]).toMatchObject({ slot, plan: 'premium' })
    expect(host.querySelector('[data-save-portal="premium"]')).not.toBeNull()
  })

  it.each([
    ['una guía', '<span data-board-guide="el-barbero"></span>'],
    ['una checklist', '<div data-board-checklist="checklist-nebuloso"></div>'],
  ])('en %s, el tablero baja solo si está encendido', async (_, page) => {
    document.body.innerHTML = page
    await mount(member())
    await act(async () => {})
    expect(BoardSlots).not.toHaveBeenCalled()
    await act(async () => root.unmount())

    document.body.innerHTML = page
    await mount(member({ plan: 'premium', board: { unread: 0, levels: {} } }))
    await act(async () => {})
    expect(host.querySelector('[data-board="true"]')).not.toBeNull()
  })

  it('con el tablero encendido, una página sin su hueco no lo baja', async () => {
    await mount(member({ board: { unread: 0, levels: {} } }))
    await act(async () => {})
    expect(BoardSlots).not.toHaveBeenCalled()
  })

  it('al montarse arranca la sincronización del progreso con la cuenta que recibe', async () => {
    const account = member({ profiles: [{ id: 'p1', isDefault: true }] })
    await mount(account)
    await act(async () => {})
    expect(startProgressSync).toHaveBeenCalledTimes(1)
    expect(startProgressSync.mock.calls[0]![0]).toMatchObject({ signedIn: true, name: 'Mariana' })
  })

  it('con sesión enseña el avatar con su nombre accesible', async () => {
    await mount(member())
    expect(host.querySelector('a[href="/entrar"]')).toBeNull()
    expect(trigger()?.getAttribute('aria-label')).toBe('Tu cuenta: Mariana')
    expect(trigger()?.getAttribute('aria-expanded')).toBe('false')
  })

  it('el menú: tu imagen, tu nombre y tu personaje con su servidor, sin correo, con la fila del plan', async () => {
    await mount(member({ profiles: [kiwi] }))
    await act(async () => trigger()!.click())
    expect(trigger()?.getAttribute('aria-expanded')).toBe('true')
    const open = menu()!
    expect(open.querySelector('.acct-menu__name')?.textContent).toBe('Mariana')
    expect(open.querySelector('.acct-menu__char')?.textContent).toBe('Kiwi · Draconiros')
    expect(open.textContent).not.toContain('mariana@ejemplo.test')
    expect(links()).toEqual([
      ['Planificador Premium', '/planificador'],
      ['Guías guardadas Premium', '/guardadas'],
      ['Resumen y ajustes', '/cuenta'],
      ['Cuenta gratis Ver Premium', '/cuenta/suscripcion'],
    ])

    await act(async () => {
      open.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
    })
    expect(menu()).toBeNull()
    expect(document.activeElement).toBe(trigger())
  })

  it('sin personaje creado invita a crearlo y lleva a /cuenta/bienvenida', async () => {
    await mount(member({ profiles: [{ ...kiwi, breedId: null }] }))
    await act(async () => trigger()!.click())
    expect(menu()!.querySelector('.acct-menu__char')?.textContent).toBe('Aún sin personaje')
    expect(links()).toEqual([
      ['Crea tu personajeTu progreso se guarda con él.', '/cuenta/bienvenida'],
      ['Planificador Premium', '/planificador'],
      ['Guías guardadas Premium', '/guardadas'],
      ['Resumen y ajustes', '/cuenta'],
      ['Cuenta gratis Ver Premium', '/cuenta/suscripcion'],
    ])
  })

  it('los enlaces a /cuenta navegan con el documento entero: los scripts de anuncios de la página de antes no siguen allí', async () => {
    await mount(member({ profiles: [{ ...kiwi, breedId: null }] }))
    await act(async () => trigger()!.click())
    const prevented: boolean[] = []
    // Después de React (que escucha en la raíz): ¿alguien canceló la navegación del navegador?
    const spy = (event: Event) => {
      prevented.push(event.defaultPrevented)
      event.preventDefault()
    }
    window.addEventListener('click', spy)
    for (const link of menu()!.querySelectorAll('a')) {
      await act(async () => {
        link.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, button: 0 }))
      })
    }
    window.removeEventListener('click', spy)
    expect(prevented).toEqual([false, false, false, false, false])
    expect(push).not.toHaveBeenCalled()
  })

  it.each(['free', 'lapsed'] as const)(
    'con el plan %s, la fila «Cuenta gratis» ofrece Ver Premium y lleva a /cuenta/suscripcion con el documento entero',
    async (plan) => {
      await mount(member({ plan, premium: false, profiles: [kiwi] }))
      await act(async () => trigger()!.click())
      const row = menu()!.querySelector<HTMLAnchorElement>('a.acct-menu__row--plan')!
      expect(row.getAttribute('href')).toBe('/cuenta/suscripcion')
      expect(row.querySelector('svg')).not.toBeNull()
      expect(row.firstElementChild?.tagName).toBe('svg')
      expect(row.textContent).toBe('Cuenta gratis Ver Premium')
      expect(row.querySelector('.acct-menu__more')?.textContent).toBe('Ver Premium')
      expect(row.classList.contains('acct-menu__row--prem')).toBe(false)
      expect(host.querySelector('a[href="/premium"]')).toBeNull()
    },
  )

  it('con Premium, la fila dice «Cuenta Premium», sin «Ver Premium», y el avatar lleva el aro', async () => {
    await mount(member({ plan: 'premium', premium: true, profiles: [kiwi] }))
    expect(trigger()!.querySelector('.acct-av--ring')).not.toBeNull()
    await act(async () => trigger()!.click())
    const row = menu()!.querySelector<HTMLAnchorElement>('a.acct-menu__row--plan')!
    expect(row.getAttribute('href')).toBe('/cuenta/suscripcion')
    expect(row.textContent).toBe('Cuenta Premium')
    expect(row.classList.contains('acct-menu__row--prem')).toBe(true)
    expect(menu()!.textContent).not.toContain('Ver Premium')
    expect(menu()!.textContent).not.toContain('Cuenta gratis')
    // El aro es de la cabecera: el avatar grande del menú no lo lleva.
    expect(menu()!.querySelector('.acct-av--ring')).toBeNull()
  })

  it('sin plan o con uno desconocido cuenta como gratis, y sin Premium el avatar no lleva aro', async () => {
    for (const plan of [undefined, 'vip']) {
      await mount(member({ plan, premium: false, profiles: [kiwi] }))
      expect(trigger()!.querySelector('.acct-av--ring')).toBeNull()
      await act(async () => trigger()!.click())
      expect(menu()!.querySelector('a.acct-menu__row--plan')?.textContent).toBe(
        'Cuenta gratis Ver Premium',
      )
      await act(async () => root.unmount())
    }
  })

  it('del aspecto solo el modo: los temas siguen en Mi cuenta, y las filas son las herramientas, el resumen, el plan y Cerrar sesión', async () => {
    await mount(member({ profiles: [kiwi] }))
    await act(async () => trigger()!.click())
    expect(menu()!.textContent).not.toContain('Apariencia')
    expect(menu()!.querySelector('input[type="radio"]')).toBeNull()
    expect(menu()!.querySelectorAll('[role="switch"]')).toHaveLength(1)
    const rows = [...menu()!.querySelectorAll('.acct-menu__row')].map((row) => row.textContent)
    expect(rows).toEqual([
      'Planificador Premium',
      'Guías guardadas Premium',
      'Resumen y ajustes',
      'Cuenta gratis Ver Premium',
      'Cerrar sesión',
    ])
  })

  /** Cada grupo del menú, con su título y sus filas («Modo» es el interruptor). */
  const groups = () =>
    [...menu()!.querySelectorAll('[role="group"]')].map((group) => [
      document.getElementById(group.getAttribute('aria-labelledby')!)?.textContent,
      ...[...group.querySelectorAll('.acct-menu__row, .acct-mode b')].map((row) => row.textContent),
    ])

  it('va por grupos: tu actividad, tus herramientas y mi cuenta (AU-31)', async () => {
    await mount(
      member({
        plan: 'premium',
        profiles: [kiwi],
        board: { unread: 1, levels: {} },
        trades: { unread: 0, turns: 1 },
      }),
    )
    await act(async () => trigger()!.click())
    expect(groups()).toEqual([
      ['Tu actividad', 'Tablero Te respondieron', 'Intercambio de almas Te toca'],
      ['Tus herramientas', 'Planificador', 'Guías guardadas'],
      ['Mi cuenta', 'Resumen y ajustes', 'Cuenta Premium', 'Modo', 'Cerrar sesión'],
    ])
  })

  it('sin el tablero ni los intercambios no hay grupo de actividad, y con uno solo va ese', async () => {
    await mount(member({ profiles: [kiwi] }))
    await act(async () => trigger()!.click())
    expect(groups().map(([title]) => title)).toEqual(['Tus herramientas', 'Mi cuenta'])
    await act(async () => root.unmount())

    await mount(member({ profiles: [kiwi], board: { unread: 0, levels: {} } }))
    await act(async () => trigger()!.click())
    expect(groups()[0]).toEqual(['Tu actividad', 'Tablero'])
  })

  it('el interruptor de huevos cambia el modo de la página y el nombre lo sigue', async () => {
    document.documentElement.setAttribute('data-mode', 'dark')
    await mount(member({ profiles: [kiwi] }))
    await act(async () => trigger()!.click())
    const name = () => menu()!.querySelector('.acct-mode .tp-mode__t span')?.textContent
    const toggle = () => menu()!.querySelector<HTMLButtonElement>('[role="switch"]')!
    expect(menu()!.querySelector('.acct-mode b')?.textContent).toBe('Modo')
    expect(name()).toBe('Oscuro')
    expect(toggle().getAttribute('aria-checked')).toBe('false')

    await act(async () => toggle().click())
    expect(document.documentElement.getAttribute('data-mode')).toBe('light')
    expect(name()).toBe('Claro')
    expect(toggle().getAttribute('aria-checked')).toBe('true')

    await act(async () => toggle().click())
    expect(document.documentElement.getAttribute('data-mode')).toBe('dark')
    expect(name()).toBe('Oscuro')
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
      cache: 'no-store',
    })
    expect(reload).toHaveBeenCalledTimes(1)
  })

  it('«Cerrar sesión» recarga también si la petición de salir no llega', async () => {
    const fetch = await mount(member())
    const reload = vi.fn()
    vi.stubGlobal('location', { ...window.location, reload })
    fetch.mockImplementation(() => Promise.reject(new TypeError('Failed to fetch')))
    await act(async () => trigger()!.click())
    const signOut = [...menu()!.querySelectorAll('button')].find(
      (button) => button.textContent === 'Cerrar sesión',
    )!
    await act(async () => signOut.click())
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

  it('arranca las guías sin conexión con Premium o con copias que borrar; gratis sin nada, no', async () => {
    startOffline.mockClear()
    await mount(member({ plan: 'premium' }))
    await vi.waitFor(() => expect(startOffline).toHaveBeenCalledTimes(1))
    await act(async () => root.unmount())
    startOffline.mockClear()

    await mount(member({ plan: 'free' }))
    await act(async () => {})
    expect(startOffline).not.toHaveBeenCalled()
    await act(async () => root.unmount())

    localStorage.setItem('ta-web:offline', '{"on":true,"guides":{}}')
    try {
      await mount(member({ plan: 'lapsed' }))
      await vi.waitFor(() => expect(startOffline).toHaveBeenCalledTimes(1))
    } finally {
      localStorage.removeItem('ta-web:offline')
    }
  })

  it('sin el tablero encendido no hay fila; encendido, lleva a él y avisa de las respuestas hasta leerlas (C1)', async () => {
    const row = () =>
      [...menu()!.querySelectorAll('.acct-menu__row')].find((r) =>
        r.textContent!.startsWith('Tablero'),
      )
    await mount(member())
    await act(async () => trigger()!.click())
    expect(row()).toBeUndefined()
    await act(async () => root.unmount())

    await mount(member({ board: { unread: 1, levels: {} } }))
    expect(host.querySelector('.acct-btn .acct-dot')).not.toBeNull()
    expect(trigger()?.getAttribute('aria-label')).toBe(
      'Tu cuenta: Mariana. Tienes respuestas nuevas',
    )
    await act(async () => trigger()!.click())
    expect(row()!.getAttribute('href')).toBe('/tablero?ver=mios')
    // Se lee con palabras; el punto es solo para la vista.
    expect(row()!.textContent).toBe('Tablero Te respondieron')
    expect(row()!.querySelector('.acct-menu__dot')?.getAttribute('aria-hidden')).toBe('true')

    await act(async () => markRead())
    expect(host.querySelector('.acct-btn .acct-dot')).toBeNull()
    expect(row()!.getAttribute('href')).toBe('/tablero')
    expect(row()!.textContent).toBe('Tablero')
  })

  it('se conecta en vivo solo si el servidor avisa, y lo deja al irse (C1)', async () => {
    const stop = vi.fn()
    startBoardLive.mockReset().mockReturnValue(stop)
    vi.useFakeTimers()
    await mount(member({ board: { unread: 0, levels: {} } }))
    await act(() => vi.advanceTimersByTimeAsync(10_000))
    expect(startBoardLive).not.toHaveBeenCalled()
    await act(async () => root.unmount())

    const board = { unread: 0, levels: {}, live: true }
    await mount(member({ board }))
    // Con la página ya cargada, y sin prisa.
    await act(() => vi.advanceTimersByTimeAsync(2000))
    expect(startBoardLive).not.toHaveBeenCalled()
    await act(() => vi.advanceTimersByTimeAsync(2000))
    vi.useRealTimers()
    await vi.waitFor(() => expect(startBoardLive).toHaveBeenCalledExactlyOnceWith(board))
    await act(async () => root.unmount())
    expect(stop).toHaveBeenCalledOnce()
  })

  it('lo que llega con la página abierta enciende el punto y baja su aviso (C1)', async () => {
    const [{ page }, { repaint }] = await Promise.all([
      import('@/components/board/news'),
      import('@/components/live/news'),
    ])
    const settle = (news: typeof page.news) => {
      page.news = news
      page.read = 0
      repaint(page)
    }
    await mount(member({ board: { unread: 0, levels: {} } }))
    const latest = { id: 'm7', post: 'a1', target: 'K', name: 'Bruma', head: null, body: 'Voy' }
    await act(async () => settle({ unread: 1, latest }))
    expect(host.querySelector('.acct-btn .acct-dot')).not.toBeNull()
    await vi.waitFor(() => expect(host.querySelector('[data-reply="m7"]')).not.toBeNull())
    await act(async () => settle(undefined))
  })

  it('la última respuesta sin leer baja su aviso; sin ninguna, no (C1)', async () => {
    await mount(member({ board: { unread: 0, levels: {} } }))
    await act(async () => {})
    expect(ReplyNotice).not.toHaveBeenCalled()
    await act(async () => root.unmount())

    const latest = {
      id: 'm1',
      post: 'a1',
      target: 'Kralamar',
      name: 'Bruma',
      head: null,
      body: 'Voy',
    }
    await mount(member({ board: { unread: 1, latest, levels: {} } }))
    await vi.waitFor(() => expect(host.querySelector('[data-reply="m1"]')).not.toBeNull())
    await act(async () => root.unmount())

    // Que alguien te sumó al grupo también, aunque no haya nada por leer.
    const added = { id: 'a1:1', post: 'a1', target: 'Kralamar', name: 'Kiwi', head: null }
    await mount(member({ board: { unread: 0, added, levels: {} } }))
    await vi.waitFor(() => expect(host.querySelector('[data-reply="a1:1"]')).not.toBeNull())
  })

  describe('los intercambios de almas (C2)', () => {
    const trades = { unread: 0, turns: 0 }
    const latest = {
      id: 'e1',
      trade: 't1',
      kind: 'accept',
      name: 'Bruma',
      head: null,
      body: null,
    }
    const row = () =>
      [...menu()!.querySelectorAll('.acct-menu__row')].find((one) =>
        one.textContent!.startsWith('Intercambio de almas'),
      )

    it('apagados no hay fila; encendidos, lleva a ellos, y con algo por mirar, a los propios', async () => {
      await mount(member())
      await act(async () => trigger()!.click())
      expect(row()).toBeUndefined()
      await act(async () => root.unmount())

      await mount(member({ trades }))
      expect(host.querySelector('.acct-btn .acct-dot')).toBeNull()
      await act(async () => trigger()!.click())
      expect(row()!.getAttribute('href')).toBe('/intercambios')
      await act(async () => root.unmount())

      // Una oferta por contestar, aunque ya se haya leído.
      await mount(member({ trades: { unread: 0, turns: 1 } }))
      expect(host.querySelector('.acct-btn .acct-dot')).not.toBeNull()
      expect(trigger()?.getAttribute('aria-label')).toBe(
        'Tu cuenta: Mariana. Hay algo nuevo en tus intercambios',
      )
      await act(async () => trigger()!.click())
      expect(row()!.getAttribute('href')).toBe('/intercambios?ver=mios')
      expect(row()!.textContent).toBe('Intercambio de almas Te toca')
      expect(row()!.querySelector('.acct-menu__dot')).not.toBeNull()
      await act(async () => root.unmount())

      // Algo sin leer que no espera respuesta suya.
      await mount(member({ trades: { unread: 1, turns: 0 } }))
      await act(async () => trigger()!.click())
      expect(row()!.textContent).toBe('Intercambio de almas Algo nuevo')
    })

    it('el botón de la lista del Ocre baja solo con su hueco y con los intercambios encendidos', async () => {
      document.body.innerHTML = '<div data-trades></div>'
      await mount(member({ plan: 'premium' }))
      await act(async () => {})
      expect(TradeSlot).not.toHaveBeenCalled()
      await act(async () => root.unmount())

      document.body.innerHTML = ''
      await mount(member({ plan: 'premium', trades }))
      await act(async () => {})
      expect(TradeSlot).not.toHaveBeenCalled()
      await act(async () => root.unmount())

      document.body.innerHTML = '<div data-trades></div>'
      await mount(member({ plan: 'premium', trades }))
      await vi.waitFor(() => expect(host.querySelector('[data-trade-slot="true"]')).not.toBeNull())
      document.body.innerHTML = ''
    })

    it('lo último sin ver baja su aviso', async () => {
      await mount(member({ trades: { unread: 1, turns: 0, latest } }))
      await vi.waitFor(() => expect(host.querySelector('[data-traded="e1"]')).not.toBeNull())
    })

    it('se conecta en vivo sin el tablero, y con los dos si están', async () => {
      const [stopBoard, stopTrades] = [vi.fn(), vi.fn()]
      startBoardLive.mockReset().mockReturnValue(stopBoard)
      startTradesLive.mockReset().mockReturnValue(stopTrades)
      const live = { ...trades, live: true }
      const pass = async () => {
        await act(() => vi.advanceTimersByTimeAsync(4000))
        vi.useRealTimers()
        await vi.waitFor(() => expect(startTradesLive).toHaveBeenCalledExactlyOnceWith(live))
        await act(async () => root.unmount())
        expect(stopTrades).toHaveBeenCalledOnce()
      }
      vi.useFakeTimers()
      await mount(member({ trades: live }))
      await pass()
      expect(startBoardLive).not.toHaveBeenCalled()

      startTradesLive.mockClear()
      stopTrades.mockClear()
      vi.useFakeTimers()
      const board = { unread: 0, levels: {}, live: true }
      await mount(member({ trades: live, board }))
      await pass()
      expect(startBoardLive).toHaveBeenCalledExactlyOnceWith(board)
      expect(stopBoard).toHaveBeenCalledOnce()
    })
  })

  it('un punto en el avatar y en «Guías guardadas» cuando Torre actualizó una guardada (PREM-13)', async () => {
    const changed = (saved: { id: number; updated?: boolean }[] | null) =>
      act(async () => {
        window.dispatchEvent(
          new CustomEvent('ta-web:offline-changed', { detail: { plan: 'premium', saved } }),
        )
      })
    await mount(member({ plan: 'premium' }))
    expect(host.querySelector('.acct-dot')).toBeNull()

    await changed([{ id: 1 }, { id: 2, updated: true }])
    expect(host.querySelector('.acct-btn .acct-dot')).not.toBeNull()
    expect(trigger()?.getAttribute('aria-label')).toBe(
      'Tu cuenta: Mariana. Torre actualizó guías que guardaste',
    )
    await act(async () => trigger()!.click())
    const row = [...menu()!.querySelectorAll('.acct-menu__row')].find(
      (r) => r.getAttribute('href') === '/guardadas',
    )!
    expect(row.textContent).toBe('Guías guardadas')
    expect(row.querySelector('.acct-menu__dot')?.getAttribute('aria-label')).toBe(
      'Torre actualizó guías que guardaste',
    )

    // Mientras no llega una lista nueva, el punto sigue; ya vista, se va.
    await changed(null)
    expect(host.querySelector('.acct-btn .acct-dot')).not.toBeNull()
    await changed([{ id: 1 }, { id: 2, updated: false }])
    expect(host.querySelector('.acct-dot')).toBeNull()
    expect(menu()!.querySelector('.acct-menu__dot')).toBeNull()
    expect(trigger()?.getAttribute('aria-label')).toBe('Tu cuenta: Mariana')
  })

  it('el punto sale con lo que dice /api/me, sin esperar a la lista de guardadas', async () => {
    await mount(member({ plan: 'premium', saved: { key: 'a', updated: true } }))
    expect(host.querySelector('.acct-btn .acct-dot')).not.toBeNull()
    // La lista que llega después manda: ya se vio.
    await act(async () => {
      window.dispatchEvent(
        new CustomEvent('ta-web:offline-changed', { detail: { saved: [{ id: 1 }] } }),
      )
    })
    expect(host.querySelector('.acct-dot')).toBeNull()
  })

  describe('«Seguir donde ibas» (PREM-8)', () => {
    const lin = { id: 'p1', name: 'Kiwi', server: 'Draconiros', head: null, readOnly: false }
    const last = (n: number, ago: number) => ({
      kind: 'checklist',
      path: '/checklist-nebuloso',
      title: 'Checklist del Dofus Nebuloso',
      n,
      total: 26,
      step: 'Misión: Hablar con el dios Anutrof',
      at: Date.now() - ago,
    })

    beforeEach(() => {
      startResume.mockClear()
      localStorage.setItem('ta-web:character', JSON.stringify({ v: 1, active: 'p1', list: [lin] }))
      localStorage.setItem(
        'ta-web:resume',
        JSON.stringify({ v: 1, by: { p1: last(12, 2 * 3_600_000), p2: last(3, 60_000) } }),
      )
    })

    afterEach(() => {
      localStorage.clear()
    })

    it('Premium: la tarjeta con lo último del personaje activo, que lo abre en ese paso', async () => {
      await mount(member({ plan: 'premium', premium: true, profiles: [kiwi] }))
      await vi.waitFor(() => expect(startResume).toHaveBeenCalledTimes(1))
      await act(async () => trigger()!.click())
      const card = menu()!.querySelector<HTMLAnchorElement>('.acct-menu__who + a.acct-resume')!
      expect(card.getAttribute('href')).toBe('/checklist-nebuloso#paso-12')
      expect(card.getAttribute('aria-label')).toBe(
        'Seguir donde ibas: Checklist del Dofus Nebuloso, paso 12 de 26, hace 2 horas',
      )
      expect([...card.children].map((child) => child.textContent)).toEqual([
        'Seguir donde ibas',
        'Checklist del Dofus Nebuloso',
        'Paso 12: Misión: Hablar con el dios Anutrof',
        '',
        'Paso 12 de 26Hace 2 horas',
      ])
    })

    it('Premium sin nada tocado con ese personaje: sin tarjeta', async () => {
      localStorage.removeItem('ta-web:resume')
      await mount(member({ plan: 'premium', premium: true, profiles: [kiwi] }))
      await act(async () => trigger()!.click())
      expect(menu()!.querySelector('.acct-resume')).toBeNull()
    })

    it('gratis o con el Premium terminado: ni tarjeta ni isla', async () => {
      for (const plan of ['free', 'lapsed'] as const) {
        await mount(member({ plan, profiles: [kiwi] }))
        await act(async () => trigger()!.click())
        expect(menu()!.querySelector('.acct-resume')).toBeNull()
        await act(async () => root.unmount())
      }
      expect(startResume).not.toHaveBeenCalled()
    })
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
      expect(document.querySelector('dialog')!.open).toBe(false)
      await vi.waitFor(() => expect(document.querySelector('dialog')).toBeNull())
      expect(fetch).toHaveBeenCalledWith('/api/auth/sign-out', expect.anything())
      expect(reload).toHaveBeenCalledTimes(1)
      expect(choice).toBeTruthy()
    })

    it('«Cancelar» cierra la pregunta y no sale ni recarga ni dice que falló', async () => {
      asking()
      const { fetch, reload } = await startSignOut()
      await act(async () => press('Cancelar').click())
      expect(document.querySelector('dialog')!.open).toBe(false)
      await vi.waitFor(() => expect(document.querySelector('dialog')).toBeNull())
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

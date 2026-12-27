// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { ImportsSection } from '@/components/members/personaje/ImportsSection'
import { PROGRESS_KEY, emptyProgress } from '@/lib/checklists/progress/store'
import { GUEST_KEY, stashGuest } from '@/lib/progress-sync/guest'
import { STATE_KEY } from '@/lib/progress-sync/queue'

const pull = vi.fn(async () => 'ok' as const)
vi.mock('@/lib/progress-sync/start', () => ({ activeSync: () => ({ pull }) }))

// UX-02 (S4, S5): en /cuenta/personaje, las importaciones de los últimos 30 días con «Deshacer la
// importación», y el progreso que se apartó en este navegador (guest.ts) para importarlo.

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

const ID = '0f8b1c2d-3e4f-4a5b-8c6d-7e8f9a0b1c2d'
const MARIANA = { id: 'p1', name: 'Mariana', breedId: 4, readOnly: false }
const ANA = { id: 'p2', name: 'Ana Lucía de los Montes Azules', breedId: 9, readOnly: false }
const DRACONA = { id: 'p3', name: 'Dracona', breedId: 2, readOnly: true }

const summary = (over: Record<string, unknown> = {}) => ({
  id: ID,
  profile: { id: ANA.id, name: ANA.name },
  createdAt: '2026-12-20T15:00:00.000Z',
  undoneAt: null,
  changed: 3,
  ...over,
})

type Call = { url: string; method: string; body?: Record<string, unknown> }
let calls: Call[]
let handler: (call: Call) => Response
let host: HTMLElement
let root: Root

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status })

beforeEach(() => {
  window.localStorage.clear()
  calls = []
  handler = () => json({ imports: [] })
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string, init?: RequestInit) => {
      const call: Call = {
        url,
        method: init?.method ?? 'GET',
        ...(typeof init?.body === 'string' && {
          body: JSON.parse(init.body) as Record<string, unknown>,
        }),
      }
      calls.push(call)
      return handler(call)
    }),
  )
  host = document.createElement('div')
  document.body.append(host)
  root = createRoot(host)
})
afterEach(() => {
  act(() => root.unmount())
  host.remove()
  vi.unstubAllGlobals()
})

const settle = async () => {
  for (let i = 0; i < 6; i++) await act(async () => void (await Promise.resolve()))
}
type Props = Parameters<typeof ImportsSection>[0]
async function mount(profiles: Props['profiles'] = [MARIANA, ANA, DRACONA], premium = true) {
  await act(async () => root.render(<ImportsSection profiles={profiles} premium={premium} />))
  await settle()
}
const button = (label: string) =>
  [...host.querySelectorAll('button')].find((b) => b.textContent === label)
const click = async (el: Element | undefined) => {
  await act(async () => (el as HTMLElement).click())
  await settle()
}
const stash = () => {
  const p = emptyProgress()
  p.quests['1203'] = { o: 'done', at: 100 }
  window.localStorage.setItem(GUEST_KEY, JSON.stringify(p))
}

describe('la sección de importaciones', () => {
  it('sin personaje, ni importaciones, ni nada apartado no enseña nada', async () => {
    await mount([])
    expect(calls).toEqual([{ url: '/api/progress/imports', method: 'GET' }])
    expect(host.textContent).toBe('')
  })

  it('con Premium siempre está la entrada a «Importar desde Dofus»', async () => {
    await mount()
    const link = host.querySelector('a[href="/cuenta/importar"]')
    expect(link?.getAttribute('aria-label')).toBe('Importar desde Dofus')
    expect(host.textContent).not.toContain('Puedes deshacerlo durante 30 días')
  })

  it('sin Premium, en su sitio va el candado', async () => {
    await mount([MARIANA], false)
    expect(host.querySelector('a[href="/cuenta/importar"]')).toBeNull()
    expect(host.textContent).toContain('Importar tus misiones desde Dofus es de Premium.')
    expect(host.querySelector('a[href="/premium"]')).not.toBeNull()
  })

  it('lista cada importación con su personaje, su fecha y «Deshacer la importación»', async () => {
    handler = () =>
      json({
        imports: [summary(), summary({ id: 'otro', undoneAt: '2026-12-20T16:00:00.000Z' })],
      })
    await mount()
    const text = host.textContent!
    expect(host.querySelector('h3')!.textContent).toBe('Importaciones')
    expect(text).toContain('En «Ana Lucía de los Montes Azules»')
    expect(text).toContain('Deshecha')
    expect(text).not.toMatch(/\b3\b/)
    const undo = [...host.querySelectorAll('button')].filter(
      (b) => b.textContent === 'Deshacer la importación',
    )
    expect(undo).toHaveLength(1)
  })

  it('un personaje renombrado en la página sale con su nombre nuevo', async () => {
    handler = () => json({ imports: [summary()] })
    await mount()
    await mount([MARIANA, { ...ANA, name: 'Ana' }, DRACONA])
    expect(host.textContent).toContain('En «Ana»')
    await click(button('Deshacer la importación'))
    expect(host.querySelector('dialog')!.textContent).toContain('«Ana»')
  })

  it('deshacer pide confirmación, deshace y la marca como deshecha', async () => {
    handler = (call) =>
      call.method === 'POST'
        ? json({ restored: 2, kept: 1, now: 9000 })
        : json({ imports: [summary()] })
    await mount()
    await click(button('Deshacer la importación'))
    const dialog = host.querySelector('dialog')!
    expect(dialog.textContent).toContain('¿Deshacer esta importación?')
    expect(dialog.textContent).toContain('«Ana Lucía de los Montes Azules»')
    expect(calls.filter((c) => c.method === 'POST')).toEqual([])
    await click(button('Deshacer'))
    expect(calls.filter((c) => c.method === 'POST')).toEqual([
      { url: `/api/progress/imports/${ID}/undo`, method: 'POST' },
    ])
    expect(host.textContent).toContain('Importación deshecha.')
    expect(button('Deshacer la importación')).toBeUndefined()
  })

  it('deshacer la del personaje de este navegador lo trae entero; la de otro, no', async () => {
    pull.mockClear()
    window.localStorage.setItem(STATE_KEY, JSON.stringify({ v: 1, profile: ANA.id }))
    handler = (call) =>
      call.method === 'POST'
        ? json({ restored: 1, kept: 0, now: 9000 })
        : json({
            imports: [summary(), summary({ id: 'otro', profile: { id: 'p1', name: 'Mariana' } })],
          })
    await mount()
    const undoButtons = () =>
      [...host.querySelectorAll('button')].filter(
        (b) => b.textContent === 'Deshacer la importación',
      )
    await click(undoButtons()[0])
    await click(button('Deshacer'))
    await settle()
    expect(pull).toHaveBeenCalledTimes(1)
    expect(pull).toHaveBeenCalledWith()
    await click(undoButtons()[0])
    await click(button('Deshacer'))
    await settle()
    expect(pull).toHaveBeenCalledTimes(1)
  })

  it('si ya no se puede deshacer, lo dice', async () => {
    handler = (call) => (call.method === 'POST' ? json({}, 404) : json({ imports: [summary()] }))
    await mount()
    await click(button('Deshacer la importación'))
    await click(button('Deshacer'))
    expect(host.textContent).toContain('Esta importación ya no se puede deshacer.')
  })
})

describe('el progreso apartado en este navegador', () => {
  it('aparece también si se aparta con la página ya abierta', async () => {
    const p = emptyProgress()
    p.quests['1203'] = { o: 'done', at: 100 }
    window.localStorage.setItem(PROGRESS_KEY, JSON.stringify(p))
    await mount()
    expect(host.textContent).not.toContain('Progreso de este navegador')
    await act(async () => void stashGuest(window.localStorage))
    await settle()
    expect(host.textContent).toContain('Progreso de este navegador')
  })

  it('se ofrece para importarlo a un personaje que guarda', async () => {
    stash()
    await mount()
    expect(host.textContent).toContain('Progreso de este navegador')
    await click(button('Importar a un personaje'))
    const radios = [...host.querySelectorAll<HTMLInputElement>('dialog input[type="radio"]')]
    expect(radios.map((radio) => radio.labels?.[0]?.textContent)).toEqual([
      'Mariana',
      'Ana Lucía de los Montes Azules',
    ])
    expect(radios[0]!.checked).toBe(true)
  })

  it('lo importa al elegido en una importación que se puede deshacer y lo quita de aquí', async () => {
    stash()
    window.localStorage.setItem(STATE_KEY, JSON.stringify({ v: 1, profile: 'p1' }))
    handler = (call) => {
      if (call.url === '/api/progress/imports' && call.method === 'POST')
        return json({ id: ID, profile: ANA.id }, 201)
      if (call.url === '/api/progress') return json({ stored: 1, skipped: 0, now: 9000 })
      return json({ imports: calls.some((c) => c.url === '/api/progress') ? [summary()] : [] })
    }
    await mount()
    await click(button('Importar a un personaje'))
    const radios = [...host.querySelectorAll<HTMLInputElement>('dialog input[type="radio"]')]
    await click(radios[1])
    await click(button('Importar'))
    expect(calls.find((c) => c.method === 'POST')).toEqual({
      url: '/api/progress/imports',
      method: 'POST',
      body: { profile: ANA.id },
    })
    expect(calls.find((c) => c.url === '/api/progress')!.body).toEqual({
      profile: ANA.id,
      import: ID,
      entries: [{ kind: 'quest', key: '1203', at: 100, value: { o: 'done' } }],
    })
    expect(window.localStorage.getItem(GUEST_KEY)).toBeNull()
    // No es el personaje de este navegador: su progreso local no se toca.
    expect(window.localStorage.getItem(PROGRESS_KEY)).toBeNull()
    expect(host.textContent).toContain(
      'Listo, el progreso de este navegador está en «Ana Lucía de los Montes Azules».',
    )
    expect(button('Deshacer la importación')).toBeDefined()
  })

  it('importado al personaje de este navegador, también se ve aquí', async () => {
    stash()
    window.localStorage.setItem(STATE_KEY, JSON.stringify({ v: 1, profile: 'p1' }))
    handler = (call) => {
      if (call.url === '/api/progress/imports' && call.method === 'POST')
        return json({ id: ID, profile: MARIANA.id }, 201)
      if (call.url === '/api/progress') return json({ stored: 1, skipped: 0, now: 9000 })
      return json({ imports: [] })
    }
    await mount()
    await click(button('Importar a un personaje'))
    await click(button('Importar'))
    const local = JSON.parse(window.localStorage.getItem(PROGRESS_KEY)!) as {
      quests: Record<string, unknown>
    }
    expect(local.quests['1203']).toEqual({ o: 'done', at: 100 })
  })

  it('si falla, lo dice y no quita nada de este navegador', async () => {
    stash()
    handler = (call) => (call.method === 'POST' ? json({}, 500) : json({ imports: [] }))
    await mount()
    await click(button('Importar a un personaje'))
    await click(button('Importar'))
    expect(host.textContent).toContain('No pudimos importarlo')
    expect(window.localStorage.getItem(GUEST_KEY)).not.toBeNull()
  })

  it('el reintento tras una subida a medias sigue en la misma importación', async () => {
    stash()
    let uploads = 0
    handler = (call) => {
      if (call.url === '/api/progress/imports' && call.method === 'POST')
        return json({ id: ID, profile: ANA.id }, 201)
      if (call.url === '/api/progress') {
        uploads++
        return uploads === 1 ? json({}, 404) : json({ stored: 1, skipped: 0, now: 9000 })
      }
      return json({ imports: [] })
    }
    await mount()
    await click(button('Importar a un personaje'))
    await click([...host.querySelectorAll<HTMLInputElement>('dialog input[type="radio"]')][1])
    await click(button('Importar'))
    expect(host.textContent).toContain('No pudimos importarlo')
    await click(button('Importar a un personaje'))
    await click([...host.querySelectorAll<HTMLInputElement>('dialog input[type="radio"]')][1])
    await click(button('Importar'))
    const starts = calls.filter((c) => c.url === '/api/progress/imports' && c.method === 'POST')
    expect(starts).toHaveLength(1)
    expect(calls.filter((c) => c.url === '/api/progress').at(-1)!.body?.import).toBe(ID)
    expect(window.localStorage.getItem(GUEST_KEY)).toBeNull()
  })

  it('si la importación ya se cerró, el reintento empieza otra', async () => {
    stash()
    let uploads = 0
    handler = (call) => {
      if (call.url === '/api/progress/imports' && call.method === 'POST')
        return json({ id: ID, profile: ANA.id }, 201)
      if (call.url === '/api/progress') {
        uploads++
        return uploads === 1
          ? json({ error: 'invalid_import' }, 400)
          : json({ stored: 1, skipped: 0, now: 9000 })
      }
      return json({ imports: [] })
    }
    await mount()
    await click(button('Importar a un personaje'))
    await click(button('Importar'))
    expect(host.textContent).toContain('No pudimos importarlo')
    await click(button('Importar a un personaje'))
    await click(button('Importar'))
    const starts = calls.filter((c) => c.url === '/api/progress/imports' && c.method === 'POST')
    expect(starts).toHaveLength(2)
  })

  it('un personaje que ya no guarda sin Premium lo dice, en vez de pedir otro intento', async () => {
    stash()
    handler = (call) =>
      call.url === '/api/progress/imports' && call.method === 'POST'
        ? json({ error: 'profile_read_only' }, 403)
        : json({ imports: [] })
    await mount()
    await click(button('Importar a un personaje'))
    await click(button('Importar'))
    expect(host.textContent).toContain('«Mariana» ya no guarda progreso sin Premium.')
    expect(host.textContent).not.toContain('inténtalo otra vez')
    expect(window.localStorage.getItem(GUEST_KEY)).not.toBeNull()
  })

  it('un personaje en su tope de progreso lo dice, en vez de pedir otro intento', async () => {
    stash()
    handler = (call) => {
      if (call.url === '/api/progress/imports' && call.method === 'POST')
        return json({ id: ID, profile: MARIANA.id }, 201)
      if (call.url === '/api/progress') return json({ error: 'profile_full' }, 413)
      return json({ imports: [] })
    }
    await mount()
    await click(button('Importar a un personaje'))
    await click(button('Importar'))
    expect(host.textContent).toContain('«Mariana» ya no tiene sitio para más progreso.')
    expect(host.textContent).not.toContain('inténtalo otra vez')
    expect(window.localStorage.getItem(GUEST_KEY)).not.toBeNull()
  })

  it('sin un personaje que guarde no se ofrece importar', async () => {
    stash()
    await mount([DRACONA])
    expect(host.textContent).toContain('Progreso de este navegador')
    expect(button('Importar a un personaje')).toBeUndefined()
  })
})

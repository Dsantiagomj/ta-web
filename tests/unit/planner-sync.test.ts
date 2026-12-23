// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { CHARACTER_KEY } from '@/lib/checklists/progress/character'
import { BEFORE_TIMES } from '@/lib/planner/client/saved'
import {
  createPlannerSync,
  pullPlanner,
  pushPlanner,
  pushPlanners,
  readSaved,
} from '@/lib/planner/client/sync'

// Lo del planificador hacia la cuenta y de vuelta, con un servidor de mentira.

const KEY = 'ta-web:planner:c1'
const json = (body: unknown, status = 200, headers = {}) =>
  new Response(JSON.stringify(body), { status, headers })
const ok = () => json({ stored: 1, skipped: 0, now: 1 })
const bodyOf = (call: unknown[]) =>
  JSON.parse((call[1] as RequestInit).body as string) as { profile: string; entries: unknown[] }

let storage: Storage
beforeEach(() => {
  storage = window.localStorage
  storage.clear()
  storage.setItem(KEY, '{"picks":["ocre"]}')
  // Los personajes de quien tiene la sesión, que apunta el arranque (progress-sync/start.ts).
  const list = ['c1', 'c2'].map((id) => ({ id, name: id }))
  storage.setItem(CHARACTER_KEY, JSON.stringify({ v: 1, active: 'c1', list }))
})
afterEach(() => vi.useRealTimers())

const pending = (id = 'c1') => readSaved(storage, id).unsent

describe('enviar lo pendiente', () => {
  it('va a nombre del personaje y, confirmado, no se envía otra vez', async () => {
    const fetcher = vi.fn(async () => ok())
    expect(await pushPlanner(storage, 'c1', fetcher)).toEqual({ status: 'ok' })
    expect(bodyOf(fetcher.mock.calls[0]!)).toEqual({
      profile: 'c1',
      entries: [{ kind: 'planner', key: 'pick:ocre', at: BEFORE_TIMES, value: true }],
    })
    expect(pending()).toEqual([])
    expect(readSaved(storage, 'c1').state.picks).toEqual(['ocre'])
    await pushPlanner(storage, 'c1', fetcher)
    expect(fetcher).toHaveBeenCalledTimes(1)
  })

  it.each([
    ['sin red', () => Promise.reject(new TypeError('red')), { status: 'retry' }],
    ['con el servidor caído', async () => json({}, 503), { status: 'retry' }],
    [
      'con demasiadas peticiones',
      async () => json({}, 429, { 'retry-after': '7' }),
      { status: 'retry', afterMs: 7000 },
    ],
    ['con la sesión caducada', async () => json({}, 401), { status: 'kept' }],
    [
      'en un personaje de solo lectura',
      async () => json({ error: 'profile_read_only' }, 403),
      { status: 'kept' },
    ],
    [
      'contra un servidor de antes, que no conoce el tipo',
      async () => json({ error: 'invalid_entries', indexes: [0] }, 400),
      { status: 'kept' },
    ],
    [
      'con posiciones que no son de este envío',
      async () => json({ error: 'invalid_entries', indexes: [7] }, 400),
      { status: 'kept' },
    ],
    [
      'con un rechazo que no señala nada',
      async () => json({ error: 'invalid_entries', indexes: [] }, 400),
      { status: 'kept' },
    ],
    ['con el perfil lleno', async () => json({ error: 'profile_full' }, 413), { status: 'kept' }],
  ])('%s no se pierde nada', async (_, fetcher, result) => {
    const before = storage.getItem(KEY)
    expect(await pushPlanner(storage, 'c1', fetcher)).toEqual(result)
    expect(storage.getItem(KEY)).toBe(before)
  })

  it('suelta solo lo que el servidor señala como inválido, y lo demás se envía', async () => {
    storage.setItem(KEY, '{"picks":["ocre","purpura","turquesa"]}')
    const fetcher = vi.fn(async (_: string, init?: RequestInit) => {
      const keys = (bodyOf([_, init]).entries as { key: string }[]).map((entry) => entry.key)
      const bad = keys.indexOf('pick:purpura')
      return bad < 0 ? ok() : json({ error: 'invalid_entries', indexes: [bad] }, 400)
    })
    expect(await pushPlanner(storage, 'c1', fetcher)).toEqual({ status: 'ok' })
    expect(fetcher).toHaveBeenCalledTimes(2)
    expect(pending()).toEqual([])
    // En este navegador sigue marcado, y no se envía en cada carga.
    expect(readSaved(storage, 'c1').state.picks).toEqual(['ocre', 'purpura', 'turquesa'])
    await pushPlanner(storage, 'c1', fetcher)
    expect(fetcher).toHaveBeenCalledTimes(2)
  })

  it('un envío rechazado entero sigue pendiente y no frena a los siguientes', async () => {
    const picks = Array.from({ length: 501 }, (_, i) => `dofus-${i}`)
    storage.setItem(KEY, JSON.stringify({ picks }))
    const fetcher = vi.fn(async (_: string, init?: RequestInit) => {
      const { entries } = bodyOf([_, init])
      if (entries.length === 1) return ok()
      return json({ error: 'invalid_entries', indexes: entries.map((_, i) => i) }, 400)
    })
    expect(await pushPlanner(storage, 'c1', fetcher)).toEqual({ status: 'kept' })
    expect(fetcher).toHaveBeenCalledTimes(2)
    expect(pending()).toHaveLength(500)
  })

  it('lo que cambia mientras el servidor lo rechaza sigue pendiente', async () => {
    storage.setItem(KEY, '{"picks":["ocre","purpura"]}')
    const later = BEFORE_TIMES + 5
    const fetcher = vi.fn(async () => {
      if (fetcher.mock.calls.length > 1) return ok()
      const at = { 'pick:ocre': BEFORE_TIMES, 'pick:purpura': later }
      storage.setItem(KEY, JSON.stringify({ picks: ['ocre'], at, unsent: Object.keys(at) }))
      return json({ error: 'invalid_entries', indexes: [1] }, 400)
    })
    expect(await pushPlanner(storage, 'c1', fetcher)).toEqual({ status: 'ok' })
    expect(pending()).toEqual(['pick:purpura'])
  })

  it('lo que otra pestaña borró al cerrar sesión mientras se enviaba no vuelve', async () => {
    await pushPlanner(storage, 'c1', async () => {
      storage.removeItem(KEY)
      return ok()
    })
    expect(storage.getItem(KEY)).toBeNull()
  })

  it('con el reloj de este aparato adelantado, lo enviado queda con la hora del servidor', async () => {
    const at = { 'pick:ocre': 9_000 }
    storage.setItem(KEY, JSON.stringify({ picks: ['ocre'], at, unsent: ['pick:ocre'] }))
    await pushPlanner(storage, 'c1', async () => json({ now: 5_000 }))
    // Quitado en otro navegador un segundo después, con la hora buena.
    const entries = [{ kind: 'planner', key: 'pick:ocre', at: 6_000, removed: true }]
    await pullPlanner(storage, 'c1', async () => json({ entries, now: 7_000 }))
    expect(readSaved(storage, 'c1').state.picks).toEqual([])
  })

  it('lo que cambia mientras se envía también sale antes de dar el envío por hecho', async () => {
    const fetcher = vi.fn(async () => {
      if (fetcher.mock.calls.length === 1) {
        const at = { 'pick:ocre': BEFORE_TIMES, 'pick:purpura': BEFORE_TIMES + 5 }
        const unsent = Object.keys(at)
        storage.setItem(KEY, JSON.stringify({ picks: ['ocre', 'purpura'], at, unsent }))
      }
      return ok()
    })
    expect(await pushPlanners(storage, ['c1'], fetcher)).toBe(true)
    expect(fetcher).toHaveBeenCalledTimes(2)
    expect(pending()).toEqual([])
  })

  it('varios personajes: cada uno lo suyo, y dice si alguno hay que reintentarlo', async () => {
    storage.setItem('ta-web:planner:c2', '{"picks":["purpura"]}')
    const fetcher = vi.fn(async (_: string, init?: RequestInit) =>
      bodyOf([_, init]).profile === 'c2' ? json({}, 500) : ok(),
    )
    expect(await pushPlanners(storage, ['c2', 'c1', 'c1', 'sin-nada'], fetcher)).toBe(false)
    expect(fetcher).toHaveBeenCalledTimes(2)
    expect(pending('c1')).toEqual([])
    expect(pending('c2')).toEqual(['pick:purpura'])
  })
})

describe('traer lo de la cuenta', () => {
  it('pide solo lo del planificador de ese personaje y lo junta', async () => {
    const entries = [{ kind: 'planner', key: 'pick:purpura', at: 5, value: true, removed: false }]
    const fetcher = vi.fn(async (_url: string) => json({ entries, now: 1 }))
    expect(await pullPlanner(storage, 'c1', fetcher)).toEqual({ status: 'ok', changed: true })
    expect(fetcher.mock.calls[0]![0]).toBe('/api/progress?profile=c1&kind=planner')
    expect(readSaved(storage, 'c1').state.picks).toEqual(['ocre', 'purpura'])
    expect(await pullPlanner(storage, 'c1', fetcher)).toEqual({ status: 'ok' })
  })

  it.each([
    ['sin red', () => Promise.reject(new TypeError('red')), 'retry'],
    ['con una respuesta rota', async () => new Response('<html>'), 'retry'],
    ['sin entradas', async () => json({}), 'retry'],
    ['con la sesión caducada', async () => json({}, 401), 'kept'],
  ])('%s no toca lo del navegador', async (_, fetcher, status) => {
    const before = storage.getItem(KEY)
    expect(await pullPlanner(storage, 'c1', fetcher)).toEqual({ status })
    expect(storage.getItem(KEY)).toBe(before)
  })
})

describe('traer mientras otro cierra la sesión', () => {
  it('lo que llega después de borrar la clave no la vuelve a crear', async () => {
    const entries = [{ kind: 'planner', key: 'pick:purpura', at: 5, value: true }]
    const fetcher = vi.fn(async () => {
      storage.removeItem(KEY)
      return json({ entries, now: 1 })
    })
    expect(await pullPlanner(storage, 'c1', fetcher)).toEqual({ status: 'ok' })
    expect(storage.getItem(KEY)).toBeNull()
  })

  it('en un navegador que aún no tenía nada de ese personaje, tampoco la crea', async () => {
    storage.removeItem(KEY)
    const entries = [{ kind: 'planner', key: 'pick:purpura', at: 5, value: true }]
    const fetcher = vi.fn(async () => {
      // Lo que hace el cierre de sesión con los personajes (signout.ts).
      storage.removeItem(CHARACTER_KEY)
      return json({ entries, now: 1 })
    })
    expect(await pullPlanner(storage, 'c1', fetcher)).toEqual({ status: 'ok' })
    expect(storage.getItem(KEY)).toBeNull()
  })

  it('con los personajes en su sitio, el navegador nuevo sí recibe lo de la cuenta', async () => {
    storage.removeItem(KEY)
    const entries = [{ kind: 'planner', key: 'pick:purpura', at: 5, value: true }]
    const fetcher = vi.fn(async () => json({ entries, now: 1 }))
    expect(await pullPlanner(storage, 'c1', fetcher)).toEqual({ status: 'ok', changed: true })
    expect(readSaved(storage, 'c1').state.picks).toEqual(['purpura'])
  })
})

describe('la página del planificador', () => {
  const server = (answers: { get?: () => Response; post?: () => Response } = {}) =>
    vi.fn(async (_: string, init?: RequestInit) =>
      init?.method === 'POST'
        ? (answers.post ?? ok)()
        : (answers.get ?? (() => json({ entries: [], now: 1 })))(),
    )
  const methods = (fetcher: ReturnType<typeof server>) =>
    fetcher.mock.calls.map(([, init]) => init?.method ?? 'GET')

  it('al llegar trae y envía, avisa solo si cambió algo, y con cada cambio envía al rato', async () => {
    vi.useFakeTimers()
    const entries = [{ kind: 'planner', key: 'pick:purpura', at: 5, value: true }]
    const fetcher = server({ get: () => json({ entries, now: 1 }) })
    const onChange = vi.fn()
    const sync = createPlannerSync({ storage, fetch: fetcher, onChange })
    sync.follow('c1')
    await vi.advanceTimersByTimeAsync(0)
    expect(methods(fetcher)).toEqual(['GET', 'POST'])
    expect(onChange).toHaveBeenCalledTimes(1)

    storage.setItem(KEY, '{"picks":["turquesa"]}')
    sync.touched()
    sync.touched()
    await vi.advanceTimersByTimeAsync(1400)
    expect(fetcher).toHaveBeenCalledTimes(2)
    await vi.advanceTimersByTimeAsync(200)
    expect(methods(fetcher)).toEqual(['GET', 'POST', 'POST'])
    sync.stop()
  })

  it('si falla, reintenta con espera creciente, y al volver la red lo hace ya', async () => {
    vi.useFakeTimers()
    let down = true
    const fetcher = server({ post: () => (down ? json({}, 503) : ok()) })
    const sync = createPlannerSync({ storage, fetch: fetcher, onChange: () => {} })
    sync.follow('c1')
    await vi.advanceTimersByTimeAsync(0)
    expect(methods(fetcher)).toEqual(['GET', 'POST'])
    await vi.advanceTimersByTimeAsync(3000)
    await vi.advanceTimersByTimeAsync(5900)
    expect(fetcher).toHaveBeenCalledTimes(3)
    down = false
    window.dispatchEvent(new Event('online'))
    await vi.advanceTimersByTimeAsync(0)
    expect(pending()).toEqual([])
    sync.stop()
  })

  it('al cambiar de personaje sale lo del que se deja y se trae lo del nuevo', async () => {
    vi.useFakeTimers()
    const fetcher = server()
    const sync = createPlannerSync({ storage, fetch: fetcher, onChange: () => {} })
    sync.follow('c1')
    await vi.advanceTimersByTimeAsync(0)
    storage.setItem(KEY, '{"picks":["turquesa"]}')
    sync.touched()
    sync.follow('c2')
    await vi.advanceTimersByTimeAsync(0)
    expect(pending('c1')).toEqual([])
    expect(fetcher.mock.calls.at(-1)![0]).toContain('profile=c2')
    sync.stop()
  })

  it('al ocultar la pestaña o cerrarla envía lo pendiente sin esperar', async () => {
    const fetcher = server()
    const sync = createPlannerSync({ storage, fetch: fetcher, onChange: () => {} })
    sync.follow('c1')
    await vi.waitFor(() => expect(pending()).toEqual([]))
    storage.setItem(KEY, '{"picks":["turquesa"]}')
    window.dispatchEvent(new Event('pagehide'))
    expect(fetcher.mock.calls.at(-1)![1]).toMatchObject({ method: 'POST', keepalive: true })
    sync.stop()
  })

  it('sin personaje no pide nada', async () => {
    const fetcher = server()
    const sync = createPlannerSync({ storage, fetch: fetcher, onChange: () => {} })
    sync.follow(null)
    window.dispatchEvent(new Event('online'))
    sync.stop()
    expect(fetcher).not.toHaveBeenCalled()
  })
})

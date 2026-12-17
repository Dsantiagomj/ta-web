// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { CHARACTER_KEY, readCharacters } from '@/lib/checklists/progress/character'
import {
  PROGRESS_KEY,
  emptyProgress,
  readProgress,
  writeProgress,
} from '@/lib/checklists/progress/store'
import { QUEUE_KEY, STATE_KEY, readQueue, readState } from '@/lib/progress-sync/queue'
import { activeSync, resetProgressSync, startProgressSync } from '@/lib/progress-sync/start'
import { switchCharacter } from '@/lib/progress-sync/switch'

// PREM-1. Cambiar de personaje: lo pendiente del que se deja sale a su nombre, se trae todo lo
// del nuevo, el navegador pasa a tener solo lo suyo y desde entonces se sincroniza con él.

vi.mock('@/components/progress-sync/openImport', () => ({ openImport: vi.fn() }))

const profiles = [
  {
    id: 'lin',
    name: 'Lin',
    isDefault: true,
    server: 'Tal Kasha',
    head: '/l.webp',
    readOnly: false,
  },
  { id: 'kiwi', name: 'Kiwi', isDefault: false, server: null, head: null, readOnly: false },
]
const me = { signedIn: true, name: 'Mariana', profiles }

type Call = { url: string; method: string; body?: { profile?: string; entries: unknown[] } }
let calls: Call[]
let pullFails = false
let pushFails = false

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status })

beforeEach(() => {
  window.localStorage.clear()
  calls = []
  pullFails = false
  pushFails = false
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string, init?: RequestInit) => {
      const call: Call = {
        url,
        method: init?.method ?? 'GET',
        body: init?.body ? (JSON.parse(String(init.body)) as Call['body']) : undefined,
      }
      calls.push(call)
      if (call.method === 'POST') {
        return pushFails ? json({}, 503) : json({ stored: 1, skipped: 0, now: 9_000 })
      }
      if (pullFails && url.includes('profile=kiwi')) return json({}, 503)
      const entries = url.includes('profile=kiwi')
        ? [
            { kind: 'quest', key: '77', at: 300, value: { o: 'done' } },
            { kind: 'soul', key: '62', at: 300 },
          ]
        : []
      return json({ profile: 'x', now: 9_000, entries })
    }),
  )
})
afterEach(() => {
  resetProgressSync()
  vi.unstubAllGlobals()
})

/** Lin atada, con su progreso y una marca que aún no ha salido. */
async function linWithUnsent() {
  const p = emptyProgress()
  p.quests['1'] = { o: 'done', at: 100 }
  p.migrated = { silvestre: 50 }
  window.localStorage.setItem(PROGRESS_KEY, JSON.stringify(p))
  window.localStorage.setItem(STATE_KEY, JSON.stringify({ v: 1, profile: 'lin', capturedAt: 100 }))
  await startProgressSync(me, vi.fn())
  await vi.waitFor(() => expect(calls.length).toBeGreaterThan(0))
  const next = readProgress(window.localStorage)
  next.quests['2'] = { o: 'done', at: 200 }
  writeProgress(window.localStorage, next)
  expect(readQueue(window.localStorage).length).toBe(1)
  calls.length = 0
}

describe('cambiar de personaje', () => {
  it('envía lo pendiente a Lin, trae a Kiwi y el navegador pasa a ser de Kiwi', async () => {
    await linWithUnsent()
    const heard = vi.fn()
    window.addEventListener('storage', heard)

    expect(await switchCharacter('kiwi')).toBe('ok')

    const post = calls.find((call) => call.method === 'POST')!
    expect(post.body).toMatchObject({ profile: 'lin', entries: [{ kind: 'quest', key: '2' }] })
    expect(calls.some((call) => call.url === '/api/progress?profile=kiwi')).toBe(true)
    const now = readProgress(window.localStorage)
    expect(Object.keys(now.quests)).toEqual(['77'])
    expect(now.souls['62']).toBe(300)
    // Las claves antiguas ya importadas en este navegador no se vuelven a ofrecer.
    expect(now.migrated).toEqual({ silvestre: 50 })
    expect(readState(window.localStorage)).toMatchObject({ profile: 'kiwi' })
    expect(readQueue(window.localStorage)).toEqual([])
    expect(readCharacters(window.localStorage)?.active).toBe('kiwi')
    expect(heard.mock.calls.some(([e]) => (e as StorageEvent).key === PROGRESS_KEY)).toBe(true)
    window.removeEventListener('storage', heard)

    // Desde ahora, lo que se marca es de Kiwi.
    calls.length = 0
    const p = readProgress(window.localStorage)
    p.quests['88'] = { o: 'done', at: 400 }
    writeProgress(window.localStorage, p)
    expect(await activeSync()!.flush()).toBe('ok')
    expect(calls.find((call) => call.method === 'POST')!.body).toMatchObject({
      profile: 'kiwi',
      entries: [{ kind: 'quest', key: '88' }],
    })
  })

  it('si lo pendiente no sale (sin red), no cambia nada y lo dice', async () => {
    await linWithUnsent()
    pushFails = true
    const before = window.localStorage.getItem(PROGRESS_KEY)
    expect(await switchCharacter('kiwi')).toBe('unsaved')
    expect(window.localStorage.getItem(PROGRESS_KEY)).toBe(before)
    expect(readState(window.localStorage).profile).toBe('lin')
    expect(readQueue(window.localStorage).length).toBe(1)
    expect(readCharacters(window.localStorage)?.active).toBe('lin')
    expect(calls.some((call) => call.url.includes('profile=kiwi'))).toBe(false)
    // Lin sigue sincronizando.
    expect(activeSync()?.stopped).toBe(false)
  })

  it('si no se puede traer a Kiwi, se queda en Lin con lo suyo', async () => {
    await linWithUnsent()
    pullFails = true
    expect(await switchCharacter('kiwi')).toBe('failed')
    expect(readState(window.localStorage).profile).toBe('lin')
    expect(Object.keys(readProgress(window.localStorage).quests).sort()).toEqual(['1', '2'])
    expect(activeSync()?.stopped).toBe(false)
  })

  it('el mismo personaje no hace nada; uno que no es de la cuenta, tampoco', async () => {
    await linWithUnsent()
    expect(await switchCharacter('lin')).toBe('same')
    expect(await switchCharacter('ajeno')).toBe('failed')
    expect(readState(window.localStorage).profile).toBe('lin')
    expect(calls.some((call) => call.method === 'GET')).toBe(false)
  })

  it('con el diálogo de importar abierto no se cambia', async () => {
    window.localStorage.setItem(STATE_KEY, JSON.stringify({ v: 1, pending: true }))
    window.localStorage.setItem(
      CHARACTER_KEY,
      JSON.stringify({ v: 1, active: 'lin', list: profiles }),
    )
    expect(await switchCharacter('kiwi')).toBe('busy')
    expect(window.localStorage.getItem(QUEUE_KEY)).toBeNull()
    expect(calls).toEqual([])
  })
})

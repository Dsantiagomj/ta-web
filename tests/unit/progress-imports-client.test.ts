import { describe, expect, it, vi } from 'vitest'

import type { SyncEntry } from '@/lib/progress-sync/entries'
import {
  IMPORTS_URL,
  listImports,
  startImport,
  undoImport,
  uploadImport,
} from '@/lib/progress-sync/imports'

// UX-02. Las llamadas del navegador a las importaciones que se pueden deshacer.

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status })
const ID = '0f8b1c2d-3e4f-4a5b-8c6d-7e8f9a0b1c2d'

type Call = { url: string; method: string; body?: Record<string, unknown> }
function server(handler: (call: Call) => Response) {
  const calls: Call[] = []
  const fetch = vi.fn(async (url: string, init?: RequestInit) => {
    const call: Call = {
      url,
      method: init?.method ?? 'GET',
      body: init?.body ? (JSON.parse(String(init.body)) as Record<string, unknown>) : undefined,
    }
    calls.push(call)
    return handler(call)
  })
  return { fetch, calls }
}

const quest = (key: string): SyncEntry => ({ kind: 'quest', key, at: 100, value: { o: 'done' } })

describe('startImport', () => {
  it('empieza la importación en el personaje elegido y devuelve el lote', async () => {
    // El servidor contesta con el id del personaje (progress-http.ts, handleImportsPost).
    const api = server(() => json({ id: ID, profile: 'kiwi' }, 201))
    expect(await startImport(api.fetch, 'kiwi')).toEqual({ status: 'ok', id: ID, profile: 'kiwi' })
    expect(api.calls).toEqual([{ url: IMPORTS_URL, method: 'POST', body: { profile: 'kiwi' } }])
  })

  it.each([
    [401, {}, 'session'],
    [403, { error: 'profile_read_only' }, 'read-only'],
    [404, { error: 'not_found' }, 'failed'],
    [500, {}, 'failed'],
  ] as const)('un %s da %s', async (status, body, expected) => {
    const api = server(() => json(body, status))
    expect(await startImport(api.fetch, 'kiwi')).toEqual({ status: expected })
  })

  it('sin red da failed', async () => {
    const fetch = vi.fn(async () => {
      throw new TypeError('offline')
    })
    expect(await startImport(fetch)).toEqual({ status: 'failed' })
  })
})

describe('listImports', () => {
  it('devuelve las importaciones del miembro', async () => {
    const imports = [
      {
        id: ID,
        profile: { id: 'kiwi', name: 'Kiwi' },
        createdAt: '2026-12-20T10:00:00.000Z',
        undoneAt: null,
        changed: 3,
      },
    ]
    const api = server(() => json({ imports }))
    expect(await listImports(api.fetch)).toEqual({ status: 'ok', imports })
    expect(api.calls[0]).toMatchObject({ url: IMPORTS_URL, method: 'GET' })
  })

  it('una respuesta sin lista o un error da failed; un 401, session', async () => {
    expect(await listImports(server(() => json({})).fetch)).toEqual({ status: 'failed' })
    expect(await listImports(server(() => json({}, 500)).fetch)).toEqual({ status: 'failed' })
    expect(await listImports(server(() => json({}, 401)).fetch)).toEqual({ status: 'session' })
  })
})

describe('undoImport', () => {
  it('deshace y devuelve cuántas filas volvieron y cuántas se quedaron', async () => {
    const api = server(() => json({ restored: 2, kept: 1, now: 9000 }))
    expect(await undoImport(api.fetch, ID)).toEqual({ status: 'ok', restored: 2, kept: 1 })
    expect(api.calls[0]).toMatchObject({ url: `${IMPORTS_URL}/${ID}/undo`, method: 'POST' })
  })

  it.each([
    [409, 'already-undone'],
    [404, 'not-found'],
    [401, 'session'],
    [403, 'failed'],
    [500, 'failed'],
  ] as const)('un %s da %s', async (status, expected) => {
    expect(await undoImport(server(() => json({}, status)).fetch, ID)).toEqual({
      status: expected,
    })
  })
})

describe('uploadImport', () => {
  it('sube todo en trozos con el lote y el personaje', async () => {
    const api = server((call) =>
      json({ stored: (call.body?.entries as unknown[]).length, skipped: 0, now: 9000 }),
    )
    const entries = Array.from({ length: 501 }, (_, index) => quest(String(index)))
    const ratios: number[] = []
    expect(
      await uploadImport(entries, {
        fetcher: api.fetch,
        importId: ID,
        profile: 'kiwi',
        onProgress: (ratio) => ratios.push(ratio),
      }),
    ).toBe('ok')
    expect(api.calls).toHaveLength(2)
    expect(api.calls[0]!.body).toMatchObject({ profile: 'kiwi', import: ID })
    expect((api.calls[0]!.body!.entries as unknown[]).length).toBe(500)
    expect((api.calls[1]!.body!.entries as unknown[]).length).toBe(1)
    expect(ratios.at(-1)).toBe(1)
  })

  it('una entrada rechazada se suelta y lo demás se guarda', async () => {
    const api = server((call) => {
      const sent = call.body?.entries as SyncEntry[]
      return sent.some((entry) => entry.key === 'bad')
        ? json({ error: 'invalid_entries', indexes: [sent.findIndex((e) => e.key === 'bad')] }, 400)
        : json({ stored: sent.length, skipped: 0, now: 9000 })
    })
    expect(
      await uploadImport([quest('1'), quest('bad'), quest('2')], {
        fetcher: api.fetch,
        importId: ID,
      }),
    ).toBe('ok')
    expect(api.calls.at(-1)!.body!.entries).toEqual([quest('1'), quest('2')])
  })

  it.each([
    [json({}, 401), 'session'],
    [json({ error: 'invalid_import' }, 400), 'closed'],
    [json({ error: 'profile_full' }, 413), 'full'],
    [json({ error: 'profile_read_only' }, 403), 'read-only'],
    [json({ error: 'bad_origin' }, 403), 'failed'],
  ] as const)('%#: para sin reintentar', async (response, expected) => {
    const api = server(() => response.clone())
    expect(await uploadImport([quest('1')], { fetcher: api.fetch, importId: ID })).toBe(expected)
    expect(api.calls).toHaveLength(1)
  })

  it('un fallo de red se reintenta y, si sigue, da failed', async () => {
    vi.useFakeTimers()
    try {
      const fetch = vi.fn(async () => {
        throw new TypeError('offline')
      })
      const result = uploadImport([quest('1')], { fetcher: fetch, importId: ID })
      await vi.runAllTimersAsync()
      expect(await result).toBe('failed')
      expect(fetch).toHaveBeenCalledTimes(3)
    } finally {
      vi.useRealTimers()
    }
  })
})

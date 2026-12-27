import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { captureStore, counts, type Capture, type Reader } from '@/lib/dofus-import/client/captures'
import type { CaptureRead } from '@/lib/dofus-import/read'

// La cola de capturas de «Importar desde Dofus»: se añaden, se leen de una en una por cada lector
// y se quitan, sin perder lo que llega mientras tanto.

const file = (name: string, type = 'image/png', size = 4) =>
  new File(['x'.repeat(size)], name, { type, lastModified: 1 })
const UNKNOWN: CaptureRead = { kind: 'unknown' }
const states = (list: readonly Capture[]) => list.map(({ state }) => state)

/** Un lector que termina cada captura cuando la prueba quiere. */
function heldReader(readers = 1) {
  const pending: { name: string; end: (read: CaptureRead | Error) => void }[] = []
  const reader: Reader = {
    readers,
    read: (image) =>
      new Promise((resolve, reject) => {
        pending.push({
          name: (image as File).name,
          end: (read) => (read instanceof Error ? reject(read) : resolve(read)),
        })
      }),
    close: vi.fn(),
  }
  return { reader, pending }
}

let revoked: string[]
beforeEach(() => {
  revoked = []
  let n = 0
  vi.stubGlobal(
    'URL',
    Object.assign(class extends URL {}, {
      createObjectURL: () => `blob:${++n}`,
      revokeObjectURL: (url: string) => revoked.push(url),
    }),
  )
})
afterEach(() => vi.unstubAllGlobals())

describe('captureStore', () => {
  it('lee en orden, una por lector, y sigue con las que llegan después', async () => {
    const { reader, pending } = heldReader()
    const store = captureStore(async () => reader)
    store.add([file('a.png'), file('b.png')])
    expect(states(store.get())).toEqual(['queued', 'queued'])
    await vi.waitFor(() => expect(pending.map(({ name }) => name)).toEqual(['a.png']))
    expect(states(store.get())).toEqual(['reading', 'queued'])
    store.add([file('c.png')])
    pending[0]!.end(UNKNOWN)
    await vi.waitFor(() => expect(states(store.get())).toEqual(['done', 'reading', 'queued']))
    expect(store.get()[0]!.read).toBe(UNKNOWN)
    pending[1]!.end(UNKNOWN)
    await vi.waitFor(() => expect(pending).toHaveLength(3))
    pending[2]!.end(UNKNOWN)
    await vi.waitFor(() => expect(states(store.get())).toEqual(['done', 'done', 'done']))
  })

  it('con dos lectores lee dos a la vez', async () => {
    const { reader, pending } = heldReader(2)
    const store = captureStore(async () => reader)
    store.add([file('a.png'), file('b.png'), file('c.png')])
    await vi.waitFor(() => expect(pending).toHaveLength(2))
    expect(states(store.get())).toEqual(['reading', 'reading', 'queued'])
  })

  it('no repite una captura ni acepta lo que no es una imagen', () => {
    const store = captureStore(async () => heldReader().reader)
    expect(store.add([file('a.png'), file('notas.txt', 'text/plain')])).toEqual({
      added: 1,
      repeated: 0,
    })
    expect(store.add([file('a.png'), file('a.png', 'image/png', 9)])).toEqual({
      added: 1,
      repeated: 1,
    })
    expect(store.get()).toHaveLength(2)
  })

  it('una que falla no para las demás', async () => {
    const { reader, pending } = heldReader()
    const store = captureStore(async () => reader)
    store.add([file('a.png'), file('b.png')])
    await vi.waitFor(() => expect(pending).toHaveLength(1))
    pending[0]!.end(new Error('rota'))
    await vi.waitFor(() => expect(states(store.get())).toEqual(['failed', 'reading']))
  })

  it('si el lector no carga, fallan las que esperan y se vuelve a pedir con la siguiente', async () => {
    const { reader, pending } = heldReader()
    const load = vi.fn<() => Promise<Reader>>().mockRejectedValueOnce(new Error('sin red'))
    load.mockResolvedValue(reader)
    const store = captureStore(load)
    store.add([file('a.png')])
    await vi.waitFor(() => expect(states(store.get())).toEqual(['failed']))
    store.retry(store.get()[0]!.id)
    await vi.waitFor(() => expect(pending).toHaveLength(1))
    expect(load).toHaveBeenCalledTimes(2)
  })

  it('quitar una suelta su imagen y no vuelve al terminar de leerse', async () => {
    const { reader, pending } = heldReader()
    const store = captureStore(async () => reader)
    store.add([file('a.png'), file('b.png')])
    await vi.waitFor(() => expect(pending).toHaveLength(1))
    store.remove(store.get()[0]!.id)
    expect(revoked).toEqual(['blob:1'])
    pending[0]!.end(UNKNOWN)
    await vi.waitFor(() => expect(pending).toHaveLength(2))
    expect(states(store.get())).toEqual(['reading'])
    store.clear()
    expect(store.get()).toEqual([])
    expect(revoked).toEqual(['blob:1', 'blob:2'])
  })

  it('avisa a quien escucha y al cerrarse suelta el lector y las imágenes', async () => {
    const { reader, pending } = heldReader()
    const store = captureStore(async () => reader)
    const heard = vi.fn()
    const stop = store.subscribe(heard)
    store.add([file('a.png')])
    expect(heard).toHaveBeenCalled()
    await vi.waitFor(() => expect(pending).toHaveLength(1))
    stop()
    store.close()
    await vi.waitFor(() => expect(reader.close).toHaveBeenCalled())
    expect(revoked).toEqual(['blob:1'])
  })
})

describe('counts', () => {
  const capture = (read: CaptureRead, accepted = false) =>
    ({ state: 'done', read, accepted }) as Capture
  const quests: CaptureRead = { kind: 'quests', rows: [], groups: [], total: null }

  it('cuenta lo que se leyó, y lo que no se sabe qué pestaña es solo si el jugador dice que sí', () => {
    expect(counts(capture({ ...quests }))).toBe(true)
    expect(counts(capture({ ...quests, issue: 'no-tab' }))).toBe(false)
    expect(counts(capture({ ...quests, issue: 'no-tab' }, true))).toBe(true)
    expect(counts(capture({ ...quests, issue: 'in-progress' }, true))).toBe(false)
    expect(counts({ state: 'reading' } as Capture)).toBe(false)
  })
})

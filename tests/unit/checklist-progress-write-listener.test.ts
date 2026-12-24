import { afterEach, describe, expect, it, vi } from 'vitest'

import {
  PROGRESS_KEY,
  emptyProgress,
  onProgressWrite,
  parseProgress,
  writeProgress,
  type ProgressStorage,
} from '@/lib/checklists/progress/store'

// El aviso de guardado del progreso (PROG-5): la sincronización con la cuenta lo escucha en vez
// de parchear localStorage.

function memory(): ProgressStorage & { data: Map<string, string> } {
  const data = new Map<string, string>()
  return {
    data,
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, value) => void data.set(key, value),
  }
}

let off: (() => void) | undefined
afterEach(() => {
  off?.()
  off = undefined
})

describe('onProgressWrite', () => {
  it('avisa con lo de antes, lo de después y el almacén de cada guardado', () => {
    const storage = memory()
    storage.data.set(PROGRESS_KEY, 'antes')
    const listener = vi.fn()
    off = onProgressWrite(listener)
    const next = emptyProgress()
    expect(writeProgress(storage, next)).toBe(true)
    const after = storage.data.get(PROGRESS_KEY)!
    expect(parseProgress(after)).toEqual(next)
    expect(listener).toHaveBeenCalledWith('antes', after, storage, true)
  })

  it('deja de avisar al soltarlo', () => {
    const listener = vi.fn()
    onProgressWrite(listener)()
    writeProgress(memory(), emptyProgress())
    expect(listener).not.toHaveBeenCalled()
  })

  it('un guardado que falla no avisa y devuelve false', () => {
    const listener = vi.fn()
    off = onProgressWrite(listener)
    const storage = memory()
    storage.setItem = () => {
      throw new Error('QuotaExceededError')
    }
    expect(writeProgress(storage, emptyProgress())).toBe(false)
    expect(listener).not.toHaveBeenCalled()
  })

  it('quien escucha y falla no rompe el guardado', () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {})
    off = onProgressWrite(() => {
      throw new Error('roto')
    })
    const storage = memory()
    expect(writeProgress(storage, emptyProgress())).toBe(true)
    expect(parseProgress(storage.data.get(PROGRESS_KEY)!)).toEqual(emptyProgress())
    expect(error).toHaveBeenCalled()
    error.mockRestore()
  })

  it('si no se puede leer lo que hay, no escribe encima ni avisa', () => {
    const storage = memory()
    const setItem = vi.spyOn(storage, 'setItem')
    vi.spyOn(storage, 'getItem').mockImplementation(() => {
      throw new DOMException('no', 'SecurityError')
    })
    const listener = vi.fn()
    const stop = onProgressWrite(listener)
    expect(writeProgress(storage, emptyProgress())).toBe(false)
    stop()
    expect(setItem).not.toHaveBeenCalled()
    expect(listener).not.toHaveBeenCalled()
  })
})

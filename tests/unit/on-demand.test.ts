// @vitest-environment happy-dom
import { describe, expect, it, vi } from 'vitest'

import { onDemand } from '@/lib/site/on-demand'
import { whenFound } from '@/lib/site/when-found'

describe('onDemand: un trozo que baja al acercarse a su botón', () => {
  it('lo pide una sola vez y lo deja a mano', async () => {
    const get = vi.fn(async () => 'menú')
    const part = onDemand(get)
    expect(part.now).toBeUndefined()
    part.prepare()
    await expect(part.load()).resolves.toBe('menú')
    expect(part.now).toBe('menú')
    expect(get).toHaveBeenCalledTimes(1)
  })

  it('si falla, la siguiente vez lo pide otra vez', async () => {
    const get = vi.fn<() => Promise<string>>()
    get.mockRejectedValueOnce(new Error('sin red')).mockResolvedValueOnce('menú')
    const part = onDemand(get)
    await expect(part.load()).rejects.toThrow('sin red')
    await expect(part.load()).resolves.toBe('menú')
  })
})

describe('whenFound: algo que la página tiene o tendrá', () => {
  it('llama ya si está, y una sola vez cuando llega', async () => {
    document.body.innerHTML = '<main></main>'
    const run = vi.fn()
    whenFound('main', run)
    expect(run).toHaveBeenCalledTimes(1)

    const later = vi.fn()
    whenFound('.qd', later)
    expect(later).not.toHaveBeenCalled()
    document.querySelector('main')!.innerHTML = '<p><i class="qd"></i></p>'
    await vi.waitFor(() => expect(later).toHaveBeenCalledTimes(1))
    document.querySelector('main')!.innerHTML = '<i class="qd"></i>'
    await new Promise((done) => setTimeout(done))
    expect(later).toHaveBeenCalledTimes(1)
  })

  it('deja de esperar cuando se le pide', async () => {
    document.body.innerHTML = '<main></main>'
    const run = vi.fn()
    whenFound('.qd', run)()
    document.querySelector('main')!.innerHTML = '<i class="qd"></i>'
    await new Promise((done) => setTimeout(done))
    expect(run).not.toHaveBeenCalled()
  })
})

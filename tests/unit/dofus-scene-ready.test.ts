import { afterEach, describe, expect, it, vi } from 'vitest'

import { sceneReady, type SceneDofus } from '@/components/dofus/DofusScene'

const dofus = {
  place: { src: '/lugar.avif', srcSet: '/lugar.avif 800w', egg: '/huevo.webp' },
} as SceneDofus

/** Una imagen que tarda `ms` en poderse pintar. */
const images = (ms: number) =>
  vi.stubGlobal(
    'Image',
    class {
      decode = () => new Promise<void>((resolve) => setTimeout(resolve, ms))
    },
  )

/** Cuánto espera la escena antes de cambiar. */
async function wait(): Promise<number> {
  let ready = -1
  const start = Date.now()
  void sceneReady(dofus).then(() => {
    ready = Date.now() - start
  })
  await vi.advanceTimersByTimeAsync(60_000)
  return ready
}

describe('sceneReady: cuándo cambia la escena del índice de Dofus', () => {
  afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllGlobals()
  })

  it('en cuanto el lugar y el huevo se pueden pintar', async () => {
    vi.useFakeTimers()
    images(120)
    expect(await wait()).toBe(120)
  })

  it('con una red lenta no espera más de medio segundo', async () => {
    vi.useFakeTimers()
    images(30_000)
    expect(await wait()).toBe(500)
  })
})

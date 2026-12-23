import type { Payload } from 'payload'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { readZoneBackground } from '@/lib/zones/read'

const { captureException } = vi.hoisted(() => ({ captureException: vi.fn() }))
vi.mock('@sentry/nextjs', () => ({ captureException }))

const failing = (error: Error) =>
  ({ findByID: vi.fn().mockRejectedValue(error) }) as unknown as Payload

describe('readZoneBackground, cuando no puede leer la imagen propia', () => {
  beforeEach(() => captureException.mockClear())

  it.each([404, 403])('con un %i la página sale sin ella y no se avisa', async (status) => {
    const payload = failing(Object.assign(new Error('no está'), { status }))
    expect(await readZoneBackground(payload, { override: 7, quest: null })).toBeNull()
    expect(captureException).not.toHaveBeenCalled()
  })

  it('con otro fallo la página sale igual, y el fallo llega a Sentry', async () => {
    const error = new Error('la base no contesta')
    expect(await readZoneBackground(failing(error), { override: 7, quest: null })).toBeNull()
    expect(captureException).toHaveBeenCalledExactlyOnceWith(error)
  })
})

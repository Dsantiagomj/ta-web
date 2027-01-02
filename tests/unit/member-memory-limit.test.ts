import { beforeEach, describe, expect, it, vi } from 'vitest'

import { clearMemoryLimits, memoryLimitCount, takeInMemory } from '@/lib/members/memory-limit'
import { overLimit, SHARED_LIMIT, SHARED_READS } from '@/lib/members/rate-limit'

// Las lecturas de un miembro se cuentan en la memoria del proceso: en la base, cada lectura
// costaba una escritura en member_rate_limit.

const NOW = 1_800_000_000_000
const LIMIT = { max: 3, windowMs: 60_000 }
/** Una base que no se puede tocar. */
const noDb = new Proxy(
  {},
  {
    get: () => {
      throw new Error('tocó la base')
    },
  },
) as never

beforeEach(clearMemoryLimits)

describe('takeInMemory', () => {
  it('deja pasar hasta el máximo en una ventana fija, y la siguiente vuelve a abrir', () => {
    const take = (at: number) => takeInMemory('a', LIMIT, at)
    expect([take(NOW), take(NOW + 1), take(NOW + 2)]).toEqual([true, true, true])
    expect(take(NOW + 3)).toBe(false)
    // Gastarla no la alarga: cuenta desde la primera petición.
    expect(take(NOW + LIMIT.windowMs - 1)).toBe(false)
    expect(take(NOW + LIMIT.windowMs)).toBe(true)
  })

  it('cada clave cuenta aparte', () => {
    for (let n = 0; n < 4; n += 1) takeInMemory('a', LIMIT, NOW)
    expect(takeInMemory('b', LIMIT, NOW)).toBe(true)
  })

  it('los contadores vencidos se tiran, los vigentes no', () => {
    for (let n = 0; n < 50; n += 1) takeInMemory(`m${n}`, LIMIT, NOW)
    takeInMemory('vigente', LIMIT, NOW + 30_000)
    expect(memoryLimitCount()).toBe(51)
    takeInMemory('otra', LIMIT, NOW + LIMIT.windowMs)
    expect(memoryLimitCount()).toBe(2)
  })

  it('todas las rutas cuentan en el mismo sitio, aunque Next las empaquete aparte', async () => {
    for (let n = 0; n < LIMIT.max; n += 1) takeInMemory('a', LIMIT, NOW)
    vi.resetModules()
    const other = await import('@/lib/members/memory-limit')
    expect(other.takeInMemory('a', LIMIT, NOW)).toBe(false)
  })
})

describe('overLimit con SHARED_READS', () => {
  it('120 por minuto y miembro sin tocar la base, y después un 429 con Retry-After', async () => {
    for (let n = 0; n < 120; n += 1) {
      expect(await overLimit(noDb, 'lin', SHARED_READS, NOW)).toBeNull()
    }
    const refused = await overLimit(noDb, 'lin', SHARED_READS, NOW)
    expect(refused?.status).toBe(429)
    expect(refused?.headers.get('retry-after')).toBe('60')
    expect(await overLimit(noDb, 'kiwi', SHARED_READS, NOW)).toBeNull()
  })

  it('las escrituras se siguen contando en la base', async () => {
    await expect(overLimit(noDb, 'lin', SHARED_LIMIT, NOW)).rejects.toThrow('tocó la base')
  })
})

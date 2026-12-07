import { describe, expect, it } from 'vitest'

import { waitForDatabase } from '@/lib/db/wait-for-database'

// La base de dev duerme con su web; el pre-deploy (`pnpm migrate`) la despertaba y se rendía
// antes de que arrancara (2026-12-07: migrate falló a las 12:16:29.25 y Postgres contestó a las
// 12:16:29.79). El pre-deploy espera a la base antes de migrar.

/** Un reloj falso: `sleep` avanza el tiempo sin esperar. */
function fakeClock() {
  let time = 0
  const slept: number[] = []
  return {
    now: () => time,
    sleep: async (ms: number) => {
      slept.push(ms)
      time += ms
    },
    slept,
  }
}

/** Una base que falla las primeras `failures` veces. */
function probeFailing(failures: number) {
  let calls = 0
  return {
    probe: async () => {
      calls++
      if (calls <= failures) throw new Error('connect ECONNREFUSED 10.0.0.1:5432')
    },
    calls: () => calls,
  }
}

describe('waitForDatabase', () => {
  it('con la base despierta, sigue sin esperar', async () => {
    const clock = fakeClock()
    const db = probeFailing(0)

    expect(await waitForDatabase({ probe: db.probe, ...clock })).toBe(1)
    expect(clock.slept).toEqual([])
  })

  it('reintenta cada 3 s mientras la base despierta', async () => {
    const clock = fakeClock()
    const db = probeFailing(4)
    const log: string[] = []

    expect(
      await waitForDatabase({ probe: db.probe, ...clock, log: (line) => log.push(line) }),
    ).toBe(5)
    expect(clock.slept).toEqual([3000, 3000, 3000, 3000])
    expect(log).toHaveLength(4)
    expect(log[0]).toBe(
      'Intento 1: la base aún no contesta (connect ECONNREFUSED 10.0.0.1:5432); reintento en 3 s.',
    )
  })

  it('se rinde a los 2 minutos con el último error', async () => {
    const clock = fakeClock()
    const db = probeFailing(Infinity)

    await expect(waitForDatabase({ probe: db.probe, ...clock })).rejects.toThrow(
      'La base no contestó en 120 s: connect ECONNREFUSED 10.0.0.1:5432',
    )
    // 120 s de espera a 3 s por intento: el primero y uno tras cada espera.
    expect(db.calls()).toBe(41)
    expect(clock.now()).toBe(120_000)
  })
})

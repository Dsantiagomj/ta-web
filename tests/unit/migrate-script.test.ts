import { describe, expect, it, vi } from 'vitest'

import { migrate, parseArgs } from '../../scripts/migrate'

const CONNECTION_ERROR = 'Error: Error: cannot connect to Postgres: \n    at Object.connect'

function runner(results: Array<{ code: number; output: string }>) {
  const calls: string[][] = []
  const run = vi.fn(async (args: string[]) => {
    calls.push(args)
    const next = results.shift()
    if (!next) throw new Error('more attempts than expected')
    return next
  })
  return { run, calls }
}

describe('parseArgs', () => {
  it('takes --wait out of the arguments passed to payload migrate', () => {
    expect(parseArgs(['--wait', '--foo'])).toEqual({ wait: true, args: ['--foo'] })
  })

  it('does not wait without --wait', () => {
    expect(parseArgs(['--foo'])).toEqual({ wait: false, args: ['--foo'] })
  })
})

describe('migrate', () => {
  it('runs payload migrate once and returns its exit code when it succeeds', async () => {
    const { run, calls } = runner([{ code: 0, output: 'Done.' }])
    const sleep = vi.fn(async () => {})

    expect(await migrate(['--wait'], { run, sleep })).toBe(0)
    expect(calls).toEqual([[]])
    expect(sleep).not.toHaveBeenCalled()
  })

  it('with --wait, retries while Postgres does not answer (a sleeping dev database waking up)', async () => {
    const { run, calls } = runner([
      { code: 1, output: CONNECTION_ERROR },
      { code: 1, output: CONNECTION_ERROR },
      { code: 0, output: 'Done.' },
    ])
    const sleep = vi.fn(async () => {})

    expect(await migrate(['--wait'], { run, sleep, attempts: 5, delayMs: 10_000 })).toBe(0)
    expect(calls).toHaveLength(3)
    expect(sleep).toHaveBeenCalledTimes(2)
    expect(sleep).toHaveBeenCalledWith(10_000)
  })

  it('with --wait, gives up after the last attempt and returns the failure code', async () => {
    const { run, calls } = runner([
      { code: 1, output: CONNECTION_ERROR },
      { code: 1, output: CONNECTION_ERROR },
      { code: 1, output: CONNECTION_ERROR },
    ])

    expect(await migrate(['--wait'], { run, sleep: async () => {}, attempts: 3 })).toBe(1)
    expect(calls).toHaveLength(3)
  })

  it('does not retry a migration that failed for another reason', async () => {
    const { run, calls } = runner([{ code: 1, output: 'error: relation "x" already exists' }])

    expect(await migrate(['--wait'], { run, sleep: async () => {} })).toBe(1)
    expect(calls).toHaveLength(1)
  })

  it('without --wait, a connection failure fails at once (local and CI keep their behavior)', async () => {
    const { run, calls } = runner([{ code: 1, output: CONNECTION_ERROR }])

    expect(await migrate([], { run, sleep: async () => {} })).toBe(1)
    expect(calls).toHaveLength(1)
  })
})

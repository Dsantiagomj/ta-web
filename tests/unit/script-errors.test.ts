import { beforeEach, describe, expect, it, vi } from 'vitest'

import { scriptErrorReporter } from '@/lib/monitoring/script-errors'

// Los scripts de `payload run` no pasan por src/instrumentation.ts: sin esto, un fallo de la
// tarea semanal de los datos del juego no llegaba a Sentry.
const init = vi.hoisted(() => vi.fn())
const captureException = vi.hoisted(() => vi.fn())
const flush = vi.hoisted(() => vi.fn(() => Promise.resolve(true)))
vi.mock('@sentry/nextjs', () => ({ init, captureException, flush }))

beforeEach(() => {
  init.mockClear()
  captureException.mockClear()
  flush.mockClear()
})

const production = {
  SENTRY_DSN: 'https://clave@sentry.invalid/1',
  RAILWAY_ENVIRONMENT_NAME: 'production',
  GIT_COMMIT_SHA: 'abc123',
}

describe('scriptErrorReporter', () => {
  it('en producción inicia Sentry con las opciones del servidor y espera a que salga el error', async () => {
    const report = scriptErrorReporter('data:refresh', production)
    expect(init).toHaveBeenCalledWith(
      expect.objectContaining({
        dsn: production.SENTRY_DSN,
        environment: 'production',
        release: 'abc123',
        beforeSend: expect.any(Function),
      }),
    )

    const error = new Error('DofusDB no responde')
    await report?.(error)
    expect(captureException).toHaveBeenCalledWith(error, { tags: { script: 'data:refresh' } })
    expect(flush).toHaveBeenCalledOnce()
  })

  it('en local, en CI o sin DSN no inicia nada', () => {
    expect(
      scriptErrorReporter('data:refresh', { SENTRY_DSN: production.SENTRY_DSN }),
    ).toBeUndefined()
    expect(
      scriptErrorReporter('data:refresh', { RAILWAY_ENVIRONMENT_NAME: 'production' }),
    ).toBeUndefined()
    expect(init).not.toHaveBeenCalled()
  })
})

import { afterEach, describe, expect, it, vi } from 'vitest'

// El arranque del servidor (src/instrumentation.ts): una configuración insegura no arranca y
// el error llega a Sentry antes.
const captureException = vi.fn()
const flush = vi.fn(() => Promise.resolve(true))
const scheduleCdnPurge = vi.fn()

vi.mock('@/lib/site/cdn-purge', () => ({ scheduleCdnPurge: () => scheduleCdnPurge() }))

vi.mock('@sentry/nextjs', () => ({
  init: vi.fn(),
  captureException: (error: unknown) => captureException(error),
  flush: () => flush(),
  captureRequestError: vi.fn(),
}))

afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllEnvs()
  captureException.mockReset()
  flush.mockClear()
  scheduleCdnPurge.mockClear()
})

const production = () => {
  vi.stubEnv('NEXT_RUNTIME', 'nodejs')
  vi.stubEnv('NODE_ENV', 'production')
  vi.stubEnv('NEXT_PUBLIC_SITE_URL', 'https://www.torrentearcano.com')
  vi.stubEnv('APP_ENV', '')
  vi.stubEnv('RAILWAY_ENVIRONMENT_NAME', '')
  vi.stubEnv('SENTRY_DSN', '')
}

describe('register', () => {
  it('con anuncios y sin PANEL_URL en producción, avisa a Sentry y sale del proceso', async () => {
    production()
    vi.stubEnv('ADS_ENABLED', '1')
    vi.stubEnv('PANEL_URL', '')
    const exit = vi.spyOn(process, 'exit').mockImplementation((() => {
      throw new Error('process.exit')
    }) as never)
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const { register } = await import('@/instrumentation')

    await expect(register()).rejects.toThrow('process.exit')
    expect(exit).toHaveBeenCalledWith(1)
    expect(captureException).toHaveBeenCalledWith(
      expect.objectContaining({ message: expect.stringMatching(/PANEL_URL/) }),
    )
    expect(flush).toHaveBeenCalled()
    expect(scheduleCdnPurge).not.toHaveBeenCalled()
  })

  it('con el panel en su host, arranca', async () => {
    production()
    vi.stubEnv('ADS_ENABLED', '1')
    vi.stubEnv('PANEL_URL', 'https://panel.torrentearcano.com')
    const { register } = await import('@/instrumentation')

    await expect(register()).resolves.toBeUndefined()
    expect(captureException).not.toHaveBeenCalled()
  })

  it('al arrancar vacía la CDN: un vaciado pendiente del proceso anterior no se pierde', async () => {
    production()
    const { register } = await import('@/instrumentation')

    await register()
    expect(scheduleCdnPurge).toHaveBeenCalledTimes(1)
  })

  it('fuera del runtime de Node no hace nada', async () => {
    production()
    vi.stubEnv('NEXT_RUNTIME', 'edge')
    const { register } = await import('@/instrumentation')

    await register()
    expect(scheduleCdnPurge).not.toHaveBeenCalled()
  })
})

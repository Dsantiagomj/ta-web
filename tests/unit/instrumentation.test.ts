import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

// El arranque del servidor (src/instrumentation.ts): una configuración insegura no arranca y
// el error llega a Sentry antes.
const captureException = vi.fn()
const flush = vi.fn(() => Promise.resolve(true))
const scheduleCdnPurge = vi.fn()
const warmUp = vi.fn(() => Promise.resolve())

vi.mock('@/lib/site/cdn-purge', () => ({ scheduleCdnPurge: () => scheduleCdnPurge() }))

vi.mock('@/lib/site/warm-up', () => ({ warmUp: () => warmUp() }))

vi.mock('@sentry/nextjs', () => ({
  init: vi.fn(),
  captureException: (error: unknown) => captureException(error),
  flush: () => flush(),
  captureRequestError: vi.fn(),
}))

// Un build de mentira: register() vacía lo guardado de NEXT_DIST_DIR, y aquí nunca puede ser el
// .next de verdad.
let build: string
const stored = () => [
  join(build, 'cache/fetch-cache/guia'),
  join(build, 'server/route-cache/pagina.html'),
]
const compiled = () => join(build, 'server/app/page.js')

beforeEach(() => {
  build = mkdtempSync(join(tmpdir(), 'instrumentation-'))
  for (const file of [...stored(), compiled()]) {
    mkdirSync(join(file, '..'), { recursive: true })
    writeFileSync(file, 'x')
  }
})

afterEach(() => {
  rmSync(build, { recursive: true, force: true })
  vi.doUnmock('@/lib/site/clear-data-cache')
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
  vi.stubEnv('NEXT_DIST_DIR', build)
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
    await vi.waitFor(() => expect(scheduleCdnPurge).toHaveBeenCalledTimes(1))
  })

  // Hasta entonces responde la versión anterior: la CDN, recién vaciada, guardaría sus páginas.
  it('la vacía después de preparar la caché, sin retener el arranque', async () => {
    production()
    let ready = () => {}
    warmUp.mockReturnValueOnce(new Promise((resolve) => (ready = resolve)))
    const { register } = await import('@/instrumentation')

    await register()
    await new Promise((resolve) => setTimeout(resolve))
    expect(warmUp).toHaveBeenCalled()
    expect(scheduleCdnPurge).not.toHaveBeenCalled()

    ready()
    await vi.waitFor(() => expect(scheduleCdnPurge).toHaveBeenCalledTimes(1))
  })

  // Next guarda en memoria las etiquetas caducadas y las pierde al reiniciar, pero el disco del
  // contenedor conserva las páginas: sin vaciarlas volvía la versión vieja hasta un día.
  it('al arrancar vacía las páginas y los datos guardados, y deja lo que compiló el build', async () => {
    production()
    const { register } = await import('@/instrumentation')

    await register()
    expect(stored().map((file) => existsSync(file))).toEqual([false, false])
    expect(existsSync(compiled())).toBe(true)
  })

  it('si no puede vaciarlas, avisa a Sentry y arranca igual', async () => {
    production()
    const failure = new Error('EACCES')
    vi.doMock('@/lib/site/clear-data-cache', () => ({
      clearDataCache: () => {
        throw failure
      },
    }))
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const { register } = await import('@/instrumentation')

    await expect(register()).resolves.toBeUndefined()
    expect(captureException).toHaveBeenCalledWith(failure)
    await vi.waitFor(() => expect(scheduleCdnPurge).toHaveBeenCalledTimes(1))
  })

  it('en next dev no toca lo guardado', async () => {
    production()
    vi.stubEnv('NODE_ENV', 'development')
    const { register } = await import('@/instrumentation')

    await register()
    expect(stored().map((file) => existsSync(file))).toEqual([true, true])
  })

  it('fuera del runtime de Node no hace nada', async () => {
    production()
    vi.stubEnv('NEXT_RUNTIME', 'edge')
    const { register } = await import('@/instrumentation')

    await register()
    expect(scheduleCdnPurge).not.toHaveBeenCalled()
    expect(stored().map((file) => existsSync(file))).toEqual([true, true])
  })
})

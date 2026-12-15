import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import {
  CDN_PURGE_DELAY_MS,
  CDN_PURGE_MAX_WAIT_MS,
  CDN_PURGE_RETRY_MS,
  cdnPurgeConfig,
  createCdnPurger,
  type CdnPurgeConfig,
  RAILWAY_GRAPHQL_URL,
} from '@/lib/site/cdn-purge'

const CONFIG: CdnPurgeConfig = {
  token: 'project-token',
  serviceId: 'service-id',
  environmentId: 'environment-id',
}

const ok = () => Response.json({ data: { purgeServiceCache: true } })

function setup(
  config: CdnPurgeConfig | null = CONFIG,
  response: () => Promise<Response> | Response = ok,
) {
  const fetch = vi.fn(async () => response())
  const report = vi.fn()
  const purger = createCdnPurger({ config, fetch, report })
  return { fetch, report, purger }
}

/** Deja que salte el temporizador y que acabe la petición del vaciado. */
async function fireTimer() {
  await vi.advanceTimersByTimeAsync(CDN_PURGE_DELAY_MS)
}

beforeEach(() => vi.useFakeTimers())
afterEach(() => vi.useRealTimers())

describe('createCdnPurger', () => {
  it('sin token o sin los ids de Railway no llama a nada', async () => {
    const { fetch, purger } = setup(null)
    purger.schedule()
    await fireTimer()
    expect(fetch).not.toHaveBeenCalled()
  })

  it('pasada la espera vacía solo el HTML de este servicio, con el token del proyecto', async () => {
    const { fetch, purger } = setup()
    purger.schedule()
    await vi.advanceTimersByTimeAsync(CDN_PURGE_DELAY_MS - 1)
    expect(fetch).not.toHaveBeenCalled()
    await vi.advanceTimersByTimeAsync(1)

    expect(fetch).toHaveBeenCalledTimes(1)
    const [url, init] = fetch.mock.calls[0] as unknown as [string, RequestInit]
    expect(url).toBe(RAILWAY_GRAPHQL_URL)
    expect(init.method).toBe('POST')
    expect(init.headers).toMatchObject({
      'Content-Type': 'application/json',
      'Project-Access-Token': 'project-token',
    })
    const body = JSON.parse(String(init.body)) as { query: string; variables: unknown }
    expect(body.query).toContain('purgeServiceCache')
    expect(body.variables).toEqual({
      input: { serviceId: 'service-id', environmentId: 'environment-id', scope: 'HTML' },
    })
  })

  it('los guardados seguidos comparten un solo vaciado', async () => {
    const { fetch, purger } = setup()
    purger.schedule()
    await vi.advanceTimersByTimeAsync(CDN_PURGE_DELAY_MS / 2)
    purger.schedule()
    purger.schedule()
    await fireTimer()
    expect(fetch).toHaveBeenCalledTimes(1)
  })

  it('cada guardado espera su medio minuto entero, aunque se sume a un vaciado programado', async () => {
    const { fetch, purger } = setup()
    purger.schedule()
    await vi.advanceTimersByTimeAsync(CDN_PURGE_DELAY_MS - 1000)
    purger.schedule()
    await vi.advanceTimersByTimeAsync(CDN_PURGE_DELAY_MS - 1)
    expect(fetch).not.toHaveBeenCalled()
    await vi.advanceTimersByTimeAsync(1)
    expect(fetch).toHaveBeenCalledTimes(1)
  })

  it('guardar sin parar no aplaza el vaciado más del máximo, y el último guardado tiene el suyo', async () => {
    const { fetch, purger } = setup()
    const step = CDN_PURGE_DELAY_MS / 3
    for (let elapsed = 0; elapsed < CDN_PURGE_MAX_WAIT_MS; elapsed += step) {
      purger.schedule()
      await vi.advanceTimersByTimeAsync(step)
    }
    expect(fetch).toHaveBeenCalledTimes(1)
    await fireTimer()
    expect(fetch).toHaveBeenCalledTimes(2)
    await vi.advanceTimersByTimeAsync(CDN_PURGE_MAX_WAIT_MS)
    expect(fetch).toHaveBeenCalledTimes(2)
  })

  it('un guardado después de un vaciado programa otro', async () => {
    const { fetch, purger } = setup()
    purger.schedule()
    await fireTimer()
    purger.schedule()
    await fireTimer()
    expect(fetch).toHaveBeenCalledTimes(2)
  })

  it('un guardado mientras la petición va de camino tiene su propio vaciado', async () => {
    let release: (response: Response) => void = () => {}
    const pending = new Promise<Response>((resolve) => (release = resolve))
    const { fetch, purger } = setup(CONFIG, () => pending)
    purger.schedule()
    await fireTimer()
    purger.schedule()
    release(ok())
    await fireTimer()
    expect(fetch).toHaveBeenCalledTimes(2)
  })

  it('si Railway rechaza el vaciado lo avisa a Sentry, sin lanzar', async () => {
    const refused = () =>
      Response.json({ data: null, errors: [{ message: 'Not Authorized' }] }, { status: 200 })
    const { report, purger } = setup(CONFIG, refused)
    purger.schedule()
    await fireTimer()
    expect(report).toHaveBeenCalledTimes(1)
    expect(String(report.mock.calls[0]?.[0])).toContain('Not Authorized')
  })

  it('también avisa de un error HTTP y de un fallo de red', async () => {
    const http = setup(CONFIG, () => new Response('bad gateway', { status: 502 }))
    http.purger.schedule()
    await fireTimer()
    expect(String(http.report.mock.calls[0]?.[0])).toContain('502')

    const network = setup(CONFIG, () => Promise.reject(new Error('socket hang up')))
    network.purger.schedule()
    await fireTimer()
    expect(String(network.report.mock.calls[0]?.[0])).toContain('socket hang up')
  })

  it('nunca pone el token en un aviso', async () => {
    const failures: (() => Promise<Response> | Response)[] = [
      () => new Response('nope', { status: 401 }),
      () => Response.json({ data: null, errors: [{ message: 'Not Authorized' }] }),
      () => Promise.reject(new Error('socket hang up')),
    ]
    for (const failure of failures) {
      const { report, purger } = setup(CONFIG, failure)
      purger.schedule()
      await fireTimer()
      expect(report).toHaveBeenCalled()
      for (const [message] of report.mock.calls) expect(String(message)).not.toContain(CONFIG.token)
    }
  })

  it('si avisar también falla, no deja una promesa rechazada sin atender', async () => {
    vi.useRealTimers()
    const unhandled = vi.fn()
    process.on('unhandledRejection', unhandled)
    try {
      const fetch = vi.fn(async () => new Response('bad gateway', { status: 502 }))
      const purger = createCdnPurger({
        config: CONFIG,
        delayMs: 0,
        fetch,
        report: () => {
          throw new Error('Sentry is down')
        },
      })
      purger.schedule()
      await vi.waitFor(() => expect(fetch).toHaveBeenCalled())
      for (let turn = 0; turn < 3; turn++) await new Promise((resolve) => setImmediate(resolve))
      expect(unhandled).not.toHaveBeenCalled()
    } finally {
      process.off('unhandledRejection', unhandled)
    }
  })

  it('un vaciado que falla se reintenta una sola vez', async () => {
    const { fetch, report, purger } = setup(
      CONFIG,
      () => new Response('bad gateway', { status: 502 }),
    )
    purger.schedule()
    await fireTimer()
    expect(fetch).toHaveBeenCalledTimes(1)
    await vi.advanceTimersByTimeAsync(CDN_PURGE_RETRY_MS)
    expect(fetch).toHaveBeenCalledTimes(2)
    await vi.advanceTimersByTimeAsync(CDN_PURGE_RETRY_MS * 10)
    expect(fetch).toHaveBeenCalledTimes(2)
    expect(report).toHaveBeenCalledTimes(2)
  })

  it('si el reintento sale bien, no hay más avisos', async () => {
    let calls = 0
    const { fetch, report, purger } = setup(CONFIG, () =>
      ++calls === 1 ? new Response('bad gateway', { status: 502 }) : ok(),
    )
    purger.schedule()
    await fireTimer()
    await vi.advanceTimersByTimeAsync(CDN_PURGE_RETRY_MS)
    expect(fetch).toHaveBeenCalledTimes(2)
    expect(report).toHaveBeenCalledTimes(1)
  })

  it('no avisa de un vaciado que Railway aceptó', async () => {
    const { report, purger } = setup()
    purger.schedule()
    await fireTimer()
    expect(report).not.toHaveBeenCalled()
  })
})

describe('cdnPurgeConfig', () => {
  const env = {
    CDN_PURGE_TOKEN: ' project-token ',
    RAILWAY_SERVICE_ID: 'service-id',
    RAILWAY_ENVIRONMENT_ID: 'environment-id',
  }

  it('lee el token y los ids que Railway pone en el servicio', () => {
    expect(cdnPurgeConfig(env)).toEqual(CONFIG)
  })

  it('falta cualquiera de los tres, o está vacío: no hay vaciado', () => {
    for (const name of Object.keys(env)) {
      expect(cdnPurgeConfig({ ...env, [name]: undefined }), name).toBeNull()
      expect(cdnPurgeConfig({ ...env, [name]: '  ' }), name).toBeNull()
    }
  })
})

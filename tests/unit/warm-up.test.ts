import { afterEach, describe, expect, it, vi } from 'vitest'

import { isWarmingUp } from '@/lib/deploy/warming'
import { warmUp } from '@/lib/site/warm-up'

const RAILWAY = { RAILWAY_ENVIRONMENT_ID: 'produccion', PORT: '8080' }
const HEALTH = '/api/health'
const POSTER = '/api/checklists/poster-progress'

/** Un servidor de mentira: apunta lo que le piden y contesta lo que diga `answer`. */
function server(answer: (path: string) => Response | Promise<Response>) {
  const asked: string[] = []
  const fetch = vi.fn(async (url: string | URL | Request) => {
    const { origin, pathname } = new URL(String(url))
    expect(origin).toBe('http://127.0.0.1:8080')
    asked.push(pathname)
    return answer(pathname)
  })
  return { asked, fetch: fetch as typeof globalThis.fetch }
}

const withChecklists = (path: string) =>
  path === POSTER
    ? Response.json([{ slug: 'checklist-progresion' }, { slug: 'lista-ocre' }])
    : new Response('ok')

describe('warmUp', () => {
  afterEach(() => vi.restoreAllMocks())

  it('pide la portada, las listas y la página de cada checklist, y mientras se está preparando', async () => {
    let during = false
    const { asked, fetch } = server((path) => {
      during ||= isWarmingUp()
      return withChecklists(path)
    })

    await warmUp({ env: RAILWAY, fetch })

    expect(asked).toEqual([
      HEALTH,
      '/',
      '/api/search/guides',
      POSTER,
      '/checklist-progresion',
      '/lista-ocre',
    ])
    expect(during).toBe(true)
    expect(isWarmingUp()).toBe(false)
  })

  it('fuera de Railway no pide nada', async () => {
    const { asked, fetch } = server(withChecklists)

    await warmUp({ env: {}, fetch })

    expect(asked).toEqual([])
    expect(isWarmingUp()).toBe(false)
  })

  it('espera a que el servidor escuche', async () => {
    let refused = 2
    const { asked, fetch } = server((path) => {
      if (refused-- > 0) throw new TypeError('fetch failed')
      return withChecklists(path)
    })

    await warmUp({ env: RAILWAY, fetch, retryMs: 1 })

    expect(asked.slice(0, 4)).toEqual([HEALTH, HEALTH, HEALTH, '/'])
    expect(asked.at(-1)).toBe('/lista-ocre')
  })

  it('una página que falla no para las demás ni el arranque', async () => {
    const { asked, fetch } = server((path) =>
      path === '/checklist-progresion' ? new Response(null, { status: 500 }) : withChecklists(path),
    )

    await warmUp({ env: RAILWAY, fetch })

    expect(asked.at(-1)).toBe('/lista-ocre')
    expect(isWarmingUp()).toBe(false)
  })

  it('sin la lista de checklists, termina igual', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const { asked, fetch } = server(() => new Response(null, { status: 500 }))

    await warmUp({ env: RAILWAY, fetch })

    expect(asked).toEqual([HEALTH, '/', '/api/search/guides', POSTER])
    // Lo que falla queda en el registro, también la portada.
    expect(warn.mock.calls.map(([message]) => message)).toEqual([
      'Caché de arranque: / respondió 500',
      'Caché de arranque: /api/search/guides respondió 500',
      `Caché de arranque: ${POSTER} respondió 500`,
    ])
    expect(isWarmingUp()).toBe(false)
  })

  it('no retiene el arranque más de su límite, aunque nada conteste', async () => {
    const { fetch } = server(() => new Promise<Response>(() => {}))

    await warmUp({ env: RAILWAY, fetch, limitMs: 20 })

    expect(isWarmingUp()).toBe(false)
  })
})

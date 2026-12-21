// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { FooterLive } from '@/components/site/FooterLive'
import { LIVE_API_PATH } from '@/lib/site/live'

// La tarjeta de Torre del pie: dice dónde emite y, cuando el pie se acerca a la pantalla,
// pregunta a /api/directo si está en directo ahora.

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

const props = {
  title: 'Directos en Twitch y en Kick',
  text: 'Si sigues el canal, Twitch te avisa cuando empieza.',
  twitchUrl: 'https://www.twitch.tv/torrentearcano',
  liveTitle: 'Torre está en directo',
  liveWatch: 'Míralo en Twitch.',
}

type Observed = { callback: IntersectionObserverCallback; disconnected: boolean }
let observers: Observed[]
let host: HTMLDivElement
let root: Root

class FakeObserver {
  private entry: Observed
  constructor(callback: IntersectionObserverCallback) {
    this.entry = { callback, disconnected: false }
    observers.push(this.entry)
  }
  observe() {}
  disconnect() {
    this.entry.disconnected = true
  }
}

/** El pie se acerca a la pantalla. */
async function approach() {
  await act(async () => {
    for (const o of observers) {
      if (!o.disconnected) {
        o.callback(
          [{ isIntersecting: true } as IntersectionObserverEntry],
          {} as IntersectionObserver,
        )
      }
    }
  })
  // Que terminen el fetch y su .json().
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 0))
  })
}

function mockFetch(response: () => Promise<Response>) {
  const fetchMock = vi.fn(response)
  vi.stubGlobal('fetch', fetchMock)
  return fetchMock
}

beforeEach(() => {
  observers = []
  vi.stubGlobal('IntersectionObserver', FakeObserver)
  host = document.createElement('div')
  document.body.append(host)
  root = createRoot(host)
})

afterEach(() => {
  act(() => root.unmount())
  host.remove()
  vi.unstubAllGlobals()
})

describe('FooterLive', () => {
  it('en el servidor, la tarjeta dice dónde emite Torre, como antes', () => {
    expect(renderToStaticMarkup(<FooterLive {...props} />)).toBe(
      '<div class="live-card"><span class="live-card__dot" aria-hidden="true"></span><p>' +
        '<span class="live-card__t">Directos en Twitch y en Kick</span>' +
        '<span class="live-card__d">Si sigues el canal, Twitch te avisa cuando empieza.</span>' +
        '</p></div>',
    )
  })

  it('no pregunta nada hasta que el pie se acerca a la pantalla', async () => {
    const fetchMock = mockFetch(async () => Response.json({ live: true }))
    await act(async () => root.render(<FooterLive {...props} />))
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('en directo, enlaza su Twitch con el título del directo', async () => {
    const fetchMock = mockFetch(async () =>
      Response.json({ live: true, title: 'Rush de todos los Dofus' }),
    )
    await act(async () => root.render(<FooterLive {...props} />))
    await approach()

    expect(fetchMock).toHaveBeenCalledTimes(1)
    expect(fetchMock).toHaveBeenCalledWith(LIVE_API_PATH, expect.anything())
    const card = host.querySelector('.live-card')!
    expect(card.classList.contains('live-card--on')).toBe(true)
    const link = card.querySelector('a')!
    expect(link.getAttribute('href')).toBe(props.twitchUrl)
    expect(link.getAttribute('target')).toBe('_blank')
    expect(link.textContent).toContain('Torre está en directo')
    expect(card.querySelector('.live-card__d')!.textContent).toBe('«Rush de todos los Dofus»')
    expect(card.textContent).not.toContain(props.title)
  })

  it('en directo sin título, invita a verlo en Twitch', async () => {
    mockFetch(async () => Response.json({ live: true }))
    await act(async () => root.render(<FooterLive {...props} />))
    await approach()
    expect(host.querySelector('.live-card__d')!.textContent).toBe('Míralo en Twitch.')
  })

  it('pregunta una sola vez, aunque el pie vuelva a acercarse', async () => {
    const fetchMock = mockFetch(async () => Response.json({ live: false }))
    await act(async () => root.render(<FooterLive {...props} />))
    await approach()
    await approach()
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })

  it.each([
    ['sin directo', async () => Response.json({ live: false })],
    ['un 500', async () => new Response('', { status: 500 })],
    ['un JSON roto', async () => new Response('no es json')],
    [
      'un error de red',
      async () => {
        throw new TypeError('network')
      },
    ],
  ])('con %s, la tarjeta se queda como estaba', async (_, answer) => {
    const fetchMock = mockFetch(answer)
    await act(async () => root.render(<FooterLive {...props} />))
    await approach()
    expect(fetchMock).toHaveBeenCalledTimes(1)
    const card = host.querySelector('.live-card')!
    expect(card.classList.contains('live-card--on')).toBe(false)
    expect(card.querySelector('a')).toBeNull()
    expect(card.textContent).toContain(props.title)
  })
})

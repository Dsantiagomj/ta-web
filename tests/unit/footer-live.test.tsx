// @vitest-environment happy-dom
import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { footerLiveFunction, footerLiveScript, liveCardHtml } from '@/components/site/footer-live'
import { SiteFooter } from '@/components/site/SiteFooter'
import { LIVE_API_PATH } from '@/lib/site/live'

// La tarjeta de Torre del pie: el servidor la pinta con dónde emite y un script inline pregunta
// a /api/directo cuando el pie se acerca a la pantalla; en directo, la cambia por el enlace a
// su Twitch con el título del directo.

const TWITCH = 'https://www.twitch.tv/torrentearcano'
const OFFLINE = 'Directos en Twitch y en KickSi sigues el canal, Twitch te avisa cuando empieza.'

type Watcher = { callback: IntersectionObserverCallback; on: boolean }
let watchers: Watcher[]
let box: HTMLElement
// La función del script, de verdad: la misma cadena que lleva la página.
const run = new Function(`return (${footerLiveFunction})`)() as (box: HTMLElement | null) => void

class FakeObserver {
  private watcher: Watcher
  constructor(callback: IntersectionObserverCallback) {
    this.watcher = { callback, on: false }
    watchers.push(this.watcher)
  }
  observe() {
    this.watcher.on = true
  }
  disconnect() {
    this.watcher.on = false
  }
}

/** El pie se acerca a la pantalla; luego, que terminen el fetch y su .json(). */
async function approach() {
  for (const w of watchers) {
    if (w.on) w.callback([{ isIntersecting: true } as IntersectionObserverEntry], {} as never)
  }
  await new Promise((resolve) => setTimeout(resolve, 0))
}

function answer(response: () => Promise<Response>) {
  const fetcher = vi.fn(response)
  vi.stubGlobal('fetch', fetcher)
  return fetcher
}

beforeEach(() => {
  watchers = []
  vi.stubGlobal('IntersectionObserver', FakeObserver)
  document.body.innerHTML = renderToStaticMarkup(<SiteFooter year={2026} />)
  box = document.querySelector<HTMLElement>('.ft-live')!
})

afterEach(() => vi.unstubAllGlobals())

describe('la tarjeta de Torre del pie', () => {
  it('en el servidor dice dónde emite Torre, sin enlace, con el script justo después', () => {
    expect(box.textContent).toBe(OFFLINE)
    expect(box.querySelector('a')).toBeNull()
    expect(box.dataset.liveUrl).toBe(TWITCH)
    const script = box.nextElementSibling!
    expect(script.tagName).toBe('SCRIPT')
    expect(script.textContent).toBe(footerLiveScript)
  })

  it('escapa los textos del panel', () => {
    expect(liveCardHtml({ title: '<b>Torre</b> & "co"', text: "it's" })).toContain(
      '<span class="live-card__t">&lt;b&gt;Torre&lt;/b&gt; &amp; &quot;co&quot;</span>' +
        '<span class="live-card__d">it&#39;s</span>',
    )
  })

  it('no pregunta nada hasta que el pie se acerca a la pantalla', () => {
    const fetcher = answer(async () => Response.json({ live: true }))
    run(box)
    expect(fetcher).not.toHaveBeenCalled()
  })

  it('en directo, enlaza su Twitch con el título del directo', async () => {
    const fetcher = answer(async () =>
      Response.json({ live: true, title: '  Rush de todos los Dofus  ' }),
    )
    run(box)
    await approach()

    expect(fetcher).toHaveBeenCalledWith(LIVE_API_PATH, expect.anything())
    const card = box.querySelector('.live-card')!
    expect(card.classList.contains('live-card--on')).toBe(true)
    expect(card.querySelector('.live-card__dot')!.getAttribute('aria-hidden')).toBe('true')
    const link = card.querySelector('a')!
    expect(link.getAttribute('href')).toBe(TWITCH)
    expect(link.getAttribute('target')).toBe('_blank')
    expect(link.getAttribute('rel')).toBe('noopener')
    expect(link.textContent).toBe('Torre está en directo (se abre en otra pestaña)')
    expect(card.querySelector('.live-card__d')!.textContent).toBe('«Rush de todos los Dofus»')
    expect(box.textContent).not.toContain('Directos en Twitch y en Kick')
    // Quien salta de enlace en enlace también oye el título del directo.
    const described = link.getAttribute('aria-describedby')!
    expect(box.querySelector(`#${described}`)!.textContent).toBe('«Rush de todos los Dofus»')
  })

  it('en directo sin título, invita a verlo en Twitch', async () => {
    answer(async () => Response.json({ live: true, title: '   ' }))
    run(box)
    await approach()
    expect(box.querySelector('.live-card__d')!.textContent).toBe('Míralo en Twitch.')
  })

  it('pregunta una sola vez, aunque el pie vuelva a acercarse', async () => {
    const fetcher = answer(async () => Response.json({ live: false }))
    run(box)
    await approach()
    await approach()
    expect(fetcher).toHaveBeenCalledTimes(1)
  })

  it.each([
    ['sin directo', async () => Response.json({ live: false })],
    ['live que no es true', async () => Response.json({ live: 'true' })],
    ['un 500', async () => new Response('', { status: 500 })],
    ['un JSON roto', async () => new Response('no es json')],
    [
      'un error de red',
      async () => {
        throw new TypeError('network')
      },
    ],
  ])('con %s, la tarjeta se queda como estaba', async (_, response) => {
    const fetcher = answer(response)
    const before = box.innerHTML
    run(box)
    await approach()
    expect(fetcher).toHaveBeenCalledTimes(1)
    expect(box.innerHTML).toBe(before)
  })

  it('sin IntersectionObserver no hace nada', () => {
    vi.stubGlobal('IntersectionObserver', undefined)
    const fetcher = answer(async () => Response.json({ live: true }))
    expect(() => run(box)).not.toThrow()
    expect(fetcher).not.toHaveBeenCalled()
  })
})

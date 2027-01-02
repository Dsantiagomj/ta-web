// @vitest-environment happy-dom
import { act, StrictMode } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'

import { AdMeasurement } from '@/components/site/AdMeasurement'
import { adsScript, measureAds } from '@/lib/ads/ads'
import { ADSENSE_SCRIPT, FLOWER_ADS_SCRIPT, liveNetworks, resolveAds } from '@/lib/ads/networks'

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

let root: Root
const events = vi.fn()
const probe = vi.fn<typeof fetch>()
const scripts: HTMLScriptElement[] = []

beforeEach(() => {
  root = createRoot(document.createElement('div'))
  window.taTrack = events
  vi.stubGlobal('fetch', probe)
  probe.mockImplementation(async () => new Response('// ok'))
  vi.spyOn(document, 'addEventListener')
  vi.spyOn(document.head, 'appendChild').mockImplementation((node) => {
    scripts.push(node as HTMLScriptElement)
    return node
  })
})

afterEach(() => {
  act(() => root.unmount())
  for (const [type, listener, options] of vi.mocked(document.addEventListener).mock.calls) {
    if (type === 'load') document.removeEventListener(type, listener, options)
  }
  document.cookie = 'ta-member=; Max-Age=0'
  delete window.taTrack
  delete window.__taAdSignals
  scripts.length = 0
  document.body.replaceChildren()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
  vi.resetAllMocks()
})

function mount() {
  act(() =>
    root.render(
      <StrictMode>
        <AdMeasurement />
      </StrictMode>,
    ),
  )
}

async function start(me?: unknown) {
  const code = adsScript({
    members: !!me,
    networks: liveNetworks(resolveAds(undefined)),
    measure: true,
  })
  document.cookie = me ? 'ta-member=1' : 'ta-member=; Max-Age=0'
  vi.spyOn(document, 'readyState', 'get').mockReturnValue('complete')
  new Function('window', 'document', 'fetch', code)(window, document, async () => {
    if (me === 'error') throw new Error('offline')
    return Response.json(me)
  })
  await new Promise((resolve) => setTimeout(resolve, 0))
}

it.each(['2.0.0', '2.0.1', '2.1.0'])('mide desde la versión estable %s', (version) => {
  expect(measureAds(version)).toBe(true)
})

it.each([undefined, '1.41.0', '2.0.0-rc.1'])('no mide antes del estreno (%s)', (version) => {
  expect(measureAds(version)).toBe(false)
})

it('mide una vez aunque el cargador vaya por delante de React y no deja elementos visibles', async () => {
  await start()
  mount()
  await vi.waitFor(() => expect(events).toHaveBeenCalledWith('adblock_clear', expect.any(Object)))
  expect(events).toHaveBeenCalledTimes(1)
  expect(probe).toHaveBeenCalledTimes(2)
  expect(document.body.children).toHaveLength(0)
  expect(scripts.map((s) => s.src)).toEqual([ADSENSE_SCRIPT])
})

it('detecta un filtro visual sin confundirlo con un fallo de red', async () => {
  mount()
  const style = document.createElement('style')
  style.textContent = '.adsbox {display:none!important}'
  document.body.append(style)
  await start({ signedIn: true, premium: false })
  await vi.waitFor(() =>
    expect(events).toHaveBeenCalledWith(
      'adblock_detected',
      expect.objectContaining({ visual: 'hidden' }),
    ),
  )
  expect(document.querySelector('.adsbox')).toBeNull()
})

it('da tiempo a que un filtro elimine el anuncio mediante MutationObserver', async () => {
  const filter = new MutationObserver(() => document.querySelector('.adsbox')?.remove())
  filter.observe(document.body, { childList: true })
  try {
    mount()
    await start()
    await vi.waitFor(() =>
      expect(events.mock.calls).toEqual([
        ['adblock_detected', { visual: 'hidden', network: 'ok' }],
      ]),
    )
    expect(document.body.children).toHaveLength(0)
  } finally {
    filter.disconnect()
  }
})

it('conserva el bloqueo visual cuando falta AbortSignal.timeout', async () => {
  vi.stubGlobal('AbortSignal', {})
  const style = document.createElement('style')
  style.textContent = '.adsbox {display:none!important}'
  document.body.append(style)
  mount()
  await start()
  await vi.waitFor(() =>
    expect(events.mock.calls).toEqual([
      ['adblock_detected', { visual: 'hidden', network: 'unknown' }],
    ]),
  )
  expect(probe).not.toHaveBeenCalled()
})

it('una caída puntual de la petición no cuenta como bloqueo', async () => {
  mount()
  probe.mockResolvedValueOnce(new Response('// ok')).mockRejectedValueOnce(new TypeError('offline'))
  await start()
  await vi.waitFor(() => expect(events).toHaveBeenCalledWith('adblock_unknown', expect.any(Object)))
})

it.each([
  ['solo la ruta publicitaria', true, 'adblock_detected'],
  ['también el control', false, 'adblock_unknown'],
] as const)('si falla %s', async (_, control, name) => {
  mount()
  probe.mockImplementation(async (url) => {
    if (!control || String(url).includes('/ads/')) throw new TypeError('Failed to fetch')
    return new Response('// ok')
  })
  await start()
  await vi.waitFor(() => expect(events).toHaveBeenCalledWith(name, expect.any(Object)))
})

it('un 404 no indica bloqueo', async () => {
  mount()
  probe.mockImplementation(async () => new Response(null, { status: 404 }))
  await start()
  await vi.waitFor(() => expect(events).toHaveBeenCalledWith('adblock_unknown', expect.any(Object)))
})

it.each([{ signedIn: true, premium: true }, 'error'])(
  'no mide con perfil premium o incierto (%j)',
  async (me) => {
    mount()
    await start(me)
    expect(probe).not.toHaveBeenCalled()
    expect(events).not.toHaveBeenCalled()
  },
)

it('sin Umami no hace pruebas', async () => {
  delete window.taTrack
  mount()
  await start()
  expect(probe).not.toHaveBeenCalled()
})

it('distingue la carga de Seedtag de la de flower-ads y no duplica señales', async () => {
  mount()
  await start()
  await vi.waitFor(() => expect(events).toHaveBeenCalledWith('adblock_clear', expect.any(Object)))
  function loaded(src: string) {
    const script = document.createElement('script')
    script.type = 'text/plain'
    script.src = src
    document.body.append(script)
    script.dispatchEvent(new Event('load'))
  }
  loaded(ADSENSE_SCRIPT)
  loaded(FLOWER_ADS_SCRIPT)
  expect(events.mock.calls.filter(([name]) => name.endsWith('_loaded'))).toEqual([
    ['adsense_loaded', undefined],
  ])
  loaded('https://t.seedtag.com/t/test.js')
  loaded('https://t.seedtag.com/t/test.js')
  expect(events.mock.calls.filter(([name]) => name.endsWith('_loaded'))).toEqual([
    ['adsense_loaded', undefined],
    ['seedtag_loaded', undefined],
  ])
})

// @vitest-environment happy-dom
import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import {
  SoulsList,
  SoulsRegionView,
  SoulsStrip,
  SoulsTools,
} from '@/components/checklist/SoulsParts'
import { startSouls } from '@/components/checklist/souls-ui'
import { onShownSouls, soulCards } from '@/lib/checklists/progress/souls-shown'
import { soulsView, type SoulsData } from '@/lib/checklists/souls'
import type { Checklist } from '@/payload-types'

// «Por región» es de Premium (DESIGN.md, Souls checklist): la página pública no trae la vista por
// región en su HTML. Con Premium, la isla la pide a /api/regiones/<slug> al elegirla; sin Premium,
// «Por región» lleva un candado, no cambia de vista y una línea dice que es de Premium.

const bring = (monsterId: number) => ({ kind: 'bring', monsterId, text: 'Lleva 1 alma' })
const data: SoulsData = {
  checklist: {
    id: 9,
    name: 'Almas del Ocre',
    slug: 'lista-ocre',
    description: 'Las almas.',
    kind: 'souls',
    legacy: { prefix: 'cosecha:' },
    updatedAt: '2026-11-14T00:00:00.000Z',
  } as unknown as Checklist,
  stages: [{ objectives: [bring(928)] }, { objectives: [bring(500), bring(501)] }],
  monsters: {
    928: { name: 'Mob Lasponja', levels: [20], boss: true, subAreaId: 1 },
    500: { name: 'Pikopi', levels: [55], archmonster: true, subAreaId: 2 },
    501: { name: 'Arakna Maja', levels: [12], archmonster: true, subAreaId: 1 },
  },
  subareas: {
    1: { name: 'Castillo de Arena', areaName: 'Astrub' },
    2: { name: 'Bosque', areaName: 'Amakna' },
  },
  dungeons: [{ name: 'Castillo de Arena', level: 25, bosses: [928] }],
  siteUrl: 'https://torrentearcano.com',
}
const view = soulsView(data)
const REGIONS = renderToStaticMarkup(<SoulsRegionView view={view} />)

const $ = <T extends Element = HTMLElement>(selector: string) =>
  document.querySelector<T>(selector)!
const $$ = <T extends Element = HTMLElement>(selector: string) => [
  ...document.querySelectorAll<T>(selector),
]
const shown = () => $('.sl-win').dataset.slShown ?? 'stage'
const lockLines = () => $$('[data-sl-lock]').map((line) => line.textContent)
const signIn = () =>
  localStorage.setItem(
    'ta-web:character',
    JSON.stringify({
      v: 1,
      active: 'c1',
      list: [{ id: 'c1', name: 'Lin', server: null, head: null, readOnly: false }],
    }),
  )
const premium = (on = true) => document.documentElement.toggleAttribute('data-premium', on)
const settle = () => new Promise((resolve) => setTimeout(resolve, 0))
const fetchMock = vi.fn()

let stop: (() => void) | undefined
beforeEach(() => {
  localStorage.clear()
  window.history.replaceState(null, '', '/lista-ocre')
  document.documentElement.setAttribute('data-js', '')
  premium(false)
  fetchMock.mockReset()
  fetchMock.mockResolvedValue(new Response(REGIONS, { status: 200 }))
  vi.stubGlobal('fetch', fetchMock)
  document.body.innerHTML = renderToStaticMarkup(
    <main className="ck sl">
      <section className="ck-win sl-win">
        <SoulsStrip view={view} />
        <SoulsTools view={view} />
        <SoulsList view={view} />
      </section>
    </main>,
  )
})
afterEach(() => {
  stop?.()
  premium(false)
  vi.unstubAllGlobals()
})

describe('el HTML', () => {
  it('la página pública no trae la vista por región; la vista previa del panel, sí', () => {
    const page = renderToStaticMarkup(<SoulsList view={view} />)
    expect(page).toContain('data-sl-view="stage"')
    expect(page).not.toContain('data-sl-view="region"')
    const preview = renderToStaticMarkup(<SoulsList view={view} regions />)
    expect(preview).toContain('data-sl-view="region"')
  })

  it('«Por región» trae su candado, que solo se ve sin Premium (CSS)', () => {
    const button = $('[data-sl-by="region"]')
    expect(button.querySelector('svg.sl-by__lock')).not.toBeNull()
    expect(button.querySelector('.sl-by__p')!.textContent).toBe(', de Premium')
  })
})

describe('sin Premium', () => {
  it('sin cuenta, «Por región» se queda por etapa y una línea dice que es de Premium', () => {
    stop = startSouls(view.island)
    expect(lockLines()).toEqual([])
    $('[data-sl-by="region"]').click()
    expect(shown()).toBe('stage')
    expect($('[data-sl-by="stage"]').getAttribute('aria-pressed')).toBe('true')
    expect(lockLines()).toEqual(['La vista por región es de Premium. Ver Premium'])
    expect($('[data-sl-lock] a').getAttribute('href')).toBe('/premium')
    expect(fetchMock).not.toHaveBeenCalled()
    // Pulsar otra vez no pone otra línea.
    $('[data-sl-by="region"]').click()
    expect(lockLines()).toHaveLength(1)
  })

  it('con cuenta gratis, una sola línea con el contador y la región', () => {
    signIn()
    stop = startSouls(view.island)
    const merged =
      'Con Premium llevas la cuenta de cuántas almas tienes de cada una y las ves por región. Ver Premium'
    expect(lockLines()).toEqual([merged])
    $('[data-sl-by="region"]').click()
    expect(shown()).toBe('stage')
    expect(lockLines()).toEqual([merged])
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('un enlace con #por=region o #region=… se abre por etapa', () => {
    window.history.replaceState(null, '', '/lista-ocre#region=Amakna')
    stop = startSouls(view.island)
    expect(shown()).toBe('stage')
    expect($('[data-sl-by="stage"]').getAttribute('aria-pressed')).toBe('true')
    expect(fetchMock).not.toHaveBeenCalled()
  })
})

describe('con Premium', () => {
  beforeEach(() => {
    signIn()
    premium()
  })

  it('al elegir «Por región» la pide, la pone y la enseña; marcar ahí marca la de la etapa', async () => {
    stop = startSouls(view.island)
    expect(lockLines()).toEqual([])
    $('[data-sl-by="region"]').click()
    await settle()
    expect(fetchMock).toHaveBeenCalledWith('/api/regiones/lista-ocre', expect.anything())
    expect(shown()).toBe('region')
    expect($('[data-sl-by="region"]').getAttribute('aria-pressed')).toBe('true')
    const panels = $$('[data-sl-view="region"] [data-sl-panel]').filter((panel) => !panel.hidden)
    expect(panels.map((panel) => panel.dataset.slPanel)).toEqual(['Astrub'])
    // Sus controles ya responden.
    expect(
      $$('[data-sl-view="region"] [data-ck-wait]').some((el) => (el as HTMLButtonElement).disabled),
    ).toBe(false)
    const box = $<HTMLInputElement>('[data-sl-view="region"] [data-sl-own="928"]')
    box.checked = true
    box.dispatchEvent(new Event('change', { bubbles: true }))
    expect($<HTMLInputElement>('[data-sl-view="stage"] [data-sl-own="928"]').checked).toBe(true)
    // Volver y elegirla otra vez no la pide de nuevo.
    $('[data-sl-by="stage"]').click()
    $('[data-sl-by="region"]').click()
    await settle()
    expect(fetchMock).toHaveBeenCalledTimes(1)
    expect(shown()).toBe('region')
  })

  it('un enlace con #region=… la pide al llegar y abre esa región', async () => {
    window.history.replaceState(null, '', '/lista-ocre#region=Amakna')
    stop = startSouls(view.island)
    await settle()
    expect(shown()).toBe('region')
    const current = $('[data-sl-view="region"] [data-sl-at][aria-current="true"]')
    expect(current.dataset.slAt).toBe('Amakna')
  })

  it('al llegar avisa de sus tarjetas, para que «Cambiar almas» las pinte también', async () => {
    stop = startSouls(view.island)
    const before = soulCards()
    let seen = 0
    const off = onShownSouls(() => {
      seen = $$('[data-sl-view="region"] .sl-soul').length
    })
    $('[data-sl-by="region"]').click()
    await settle()
    off()
    expect(soulCards()).not.toBe(before)
    expect(seen).toBeGreaterThan(0)
  })

  it.each([
    ['otra etapa', () => $$('[data-sl-view="stage"] [data-sl-at]')[1]!.click()],
    ['«Por etapa»', () => $('[data-sl-by="stage"]').click()],
  ])('si mientras llega se elige %s, no salta a la región', async (_, leave) => {
    stop = startSouls(view.island)
    $('[data-sl-by="region"]').click()
    leave()
    await settle()
    expect(shown()).toBe('stage')
    expect(window.location.hash).not.toContain('region')
    // Ya está en la página: elegirla otra vez la abre sin otra petición.
    $('[data-sl-by="region"]').click()
    await settle()
    expect(shown()).toBe('region')
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })

  it('un enlace que esperaba a Premium no salta si antes se eligió otra etapa', async () => {
    premium(false)
    window.history.replaceState(null, '', '/lista-ocre#region=Amakna')
    stop = startSouls(view.island)
    $$('[data-sl-view="stage"] [data-sl-at]')[1]!.click()
    premium()
    await settle()
    expect(shown()).toBe('stage')
    expect(fetchMock).not.toHaveBeenCalled()
  })

  // data-premium llega con /api/me, a veces después de arrancar.
  it.each(['', '#region=Amakna'])(
    'pulsar «Por región» justo antes de que llegue Premium la abre al llegar (enlace: «%s»)',
    async (hash) => {
      premium(false)
      window.history.replaceState(null, '', `/lista-ocre${hash}`)
      stop = startSouls(view.island)
      $('[data-sl-by="region"]').click()
      expect(shown()).toBe('stage')
      premium()
      await settle()
      expect(shown()).toBe('region')
      expect(lockLines()).toEqual([])
      expect(fetchMock).toHaveBeenCalledTimes(1)
    },
  )

  it.each([401, 403])('si el Premium ya no vale (%i), dice que es de Premium', async (status) => {
    fetchMock.mockResolvedValue(new Response('', { status }))
    stop = startSouls(view.island)
    $('[data-sl-by="region"]').click()
    await settle()
    expect(shown()).toBe('stage')
    expect($('.toast').textContent).toContain('La vista por región es de Premium.')
  })

  it('si no llega, se queda por etapa y lo dice', async () => {
    fetchMock.mockResolvedValue(new Response('', { status: 500 }))
    stop = startSouls(view.island)
    $('[data-sl-by="region"]').click()
    await settle()
    expect(shown()).toBe('stage')
    expect($('[role="status"].toast, .toast')?.textContent ?? document.body.textContent).toContain(
      'No se pudo cargar la vista por región. Inténtalo otra vez.',
    )
    expect($$('[data-sl-view="region"]')).toHaveLength(0)
  })
})

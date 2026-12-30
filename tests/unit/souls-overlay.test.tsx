// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'

import { counterStrings as k } from '@/components/checklist/counter-strings'
import {
  SoulsList,
  SoulsRegionView,
  SoulsStrip,
  SoulsTools,
} from '@/components/checklist/SoulsParts'
import { startSouls } from '@/components/checklist/souls-ui'
import { overlayButtonStrings as opener } from '@/components/game/overlay/button-strings'
import { SoulsOverlay } from '@/components/game/overlay/SoulsOverlay'
import { soulsWindowStrings as w } from '@/components/game/overlay/souls-strings'
import { overlaySettingsStrings as g, overlayStrings as s } from '@/components/game/overlay/strings'
import { AccountButton } from '@/components/site/AccountButton'
import { soulsView, type SoulsData } from '@/lib/checklists/souls'
import { soulsStrings as o } from '@/lib/checklists/strings'
import type { Checklist } from '@/payload-types'

// «Encima del juego» en el Ocre (ocre-encima-region S1; prototipo encima-ocre, opción A «Lista»): la
// lista de una etapa o una región, con la casilla, el nombre que se copia y el contador; ‹ › entre
// etapas o regiones, la lupa y los ajustes. La ventana es un espejo de la página: lee sus almas y
// pulsa sus controles, con la isla de verdad (souls-ui) debajo.

vi.mock('@/lib/progress-sync/start', () => ({ startProgressSync: vi.fn() }))
vi.mock('@/lib/offline/start', () => ({ startOffline: vi.fn() }))
vi.mock('@/components/game/resume-island', () => ({ startResume: vi.fn() }))
vi.mock('@/components/game/team-island', () => ({ startTeam: vi.fn() }))
vi.mock('@/components/game/quest-done-island', () => ({ startQuestDone: vi.fn() }))
;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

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
  stages: [{ objectives: [bring(928)] }, { objectives: [bring(500), bring(501), bring(502)] }],
  monsters: {
    928: { name: 'Mob Lasponja', levels: [20], boss: true, subAreaId: 1 },
    500: { name: 'Pikopi', levels: [55], archmonster: true, subAreaId: 2 },
    501: { name: 'Arakna Maja', levels: [12], archmonster: true, subAreaId: 1 },
    502: { name: 'Tofu Real', levels: [30], boss: true, subAreaId: 2 },
  },
  subareas: {
    1: { name: 'Castillo de Arena', areaName: 'Astrub' },
    2: { name: 'Bosque', areaName: 'Amakna' },
  },
  dungeons: [{ name: 'Castillo de Arena', level: 25, bosses: [928] }],
  siteUrl: 'https://torrentearcano.com',
}
const view = soulsView(data)

/** La página del Ocre como la sirve el servidor: con `regions`, la de la vista previa del panel. */
const pageHtml = (regions: boolean) =>
  renderToStaticMarkup(
    <>
      <h1>Almas del Ocre</h1>
      <main className="ck sl">
        <section className="ck-win sl-win">
          <SoulsStrip view={view} />
          <SoulsTools view={view} />
          <SoulsList view={view} regions={regions} />
        </section>
      </main>
    </>,
  )

const owning = (counts: Record<number, number>) =>
  localStorage.setItem(
    'ta-web:progress',
    JSON.stringify({
      v: 1,
      quests: {},
      steps: {},
      souls: Object.fromEntries(Object.keys(counts).map((id) => [id, 1])),
      soulCounts: Object.fromEntries(Object.entries(counts).filter(([, n]) => n > 1)),
    }),
  )

beforeAll(async () => void (await import('@/components/game/overlay/SoulsWindow')))

describe('el hueco de «Encima del juego» en la franja del Ocre', () => {
  it('la franja lo pinta vacío, con la checklist a la que pertenece', () => {
    const markup = renderToStaticMarkup(<SoulsStrip view={view} />)
    expect(markup).toMatch(/<span[^>]*data-overlay-souls="lista-ocre"[^>]*><\/span>/)
    expect(markup).not.toContain(opener.open)
  })
})

describe('quién recibe el botón en el Ocre', () => {
  let root: Root
  const member = (plan: 'free' | 'premium') => ({
    signedIn: true as const,
    name: 'Mariana',
    email: 'mariana@ejemplo.test',
    avatar: null,
    premium: plan === 'premium',
    plan,
    profiles: [],
  })

  beforeEach(() => {
    document.body.innerHTML = pageHtml(false)
    vi.stubGlobal(
      'fetch',
      vi.fn(() => Promise.resolve(new Response('{}'))),
    )
  })
  afterEach(async () => {
    await act(async () => root?.unmount())
    vi.unstubAllGlobals()
    document.body.innerHTML = ''
  })

  async function mount(plan: 'free' | 'premium') {
    const host = document.createElement('div')
    document.body.append(host)
    root = createRoot(host)
    await act(async () => root.render(<AccountButton member={member(plan)} />))
    await act(async () => {})
    await act(async () => {})
  }

  it('Premium lo tiene, dentro del hueco', async () => {
    await mount('premium')
    const slot = document.querySelector('[data-overlay-souls]')!
    await vi.waitFor(() =>
      expect(slot.querySelector(`button[aria-label="${opener.openSouls}"]`)).not.toBeNull(),
    )
  })

  it('con cuenta gratis, no', async () => {
    await mount('free')
    await act(async () => {})
    expect(document.querySelector(`button[aria-label="${opener.openSouls}"]`)).toBeNull()
  })
})

describe('«Encima del juego» en el Ocre, la lista', () => {
  let host: HTMLDivElement
  let root: Root
  let pip: Document
  let fakeWin: Window
  let stopIsland: (() => void) | undefined
  let writeText: ReturnType<typeof vi.fn>

  function start({ regions = false, premium = true } = {}) {
    document.body.innerHTML = pageHtml(regions)
    document.documentElement.toggleAttribute('data-premium', premium)
    stopIsland = startSouls(view.island)
  }

  beforeEach(() => {
    localStorage.clear()
    window.history.replaceState(null, '', '/lista-ocre')
    document.documentElement.setAttribute('data-js', '')
    pip = document.implementation.createHTMLDocument('')
    writeText = vi.fn(async () => {})
    fakeWin = {
      document: pip,
      closed: false,
      focus: vi.fn(),
      close: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      navigator: { clipboard: { writeText } },
      localStorage,
    } as unknown as Window
  })

  afterEach(() => {
    act(() => root.unmount())
    stopIsland?.()
    stopIsland = undefined
    document.documentElement.removeAttribute('data-premium')
    delete (window as { documentPictureInPicture?: unknown }).documentPictureInPicture
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
    vi.useRealTimers()
  })

  const inWindow = <T extends HTMLElement = HTMLElement>(selector: string) =>
    pip.querySelector<T>(selector)
  const allInWindow = (selector: string) => [...pip.querySelectorAll<HTMLElement>(selector)]
  const rows = () =>
    allInWindow('.ovo-row').map((row) => row.querySelector('.ovo-name')!.textContent)
  const row = (id: number) => inWindow(`.ovo-row[data-soul="${id}"]`)!
  const pageRow = (id: number) =>
    document.querySelector<HTMLElement>(`[data-sl-view="stage"] .sl-soul[data-soul="${id}"]`)!
  const pageBox = (id: number) => pageRow(id).querySelector<HTMLInputElement>('[data-sl-own]')!
  const titleText = () => inWindow('.ov__title')!.textContent
  const where = () => inWindow('.ovo-nav small')!.textContent
  const press = async (selector: string) => act(async () => inWindow(selector)!.click())
  const pick = async (label: string) =>
    act(async () => {
      const input = allInWindow('.ovset label').find((one) => one.textContent === label)!
      input.querySelector('input')!.click()
    })

  async function open() {
    const requestWindow = vi.fn(async () => fakeWin)
    ;(window as { documentPictureInPicture?: unknown }).documentPictureInPicture = { requestWindow }
    host = document.createElement('div')
    document.body.append(host)
    root = createRoot(host)
    await act(async () => root.render(<SoulsOverlay title="Almas del Ocre" />))
    await act(async () => host.querySelector<HTMLButtonElement>('.enc-open')!.click())
    return requestWindow
  }

  it('abre la ventana pequeña en la etapa de la página, con sus almas en fila', async () => {
    owning({ 928: 1 })
    start()
    const requestWindow = await open()
    expect(requestWindow).toHaveBeenCalledWith({ width: 320, height: 440 })
    expect(pip.title).toBe(opener.windowTitle('Almas del Ocre'))
    expect(titleText()).toBe('Etapa 1 · Jefes')
    expect(inWindow('.ovo-count')!.textContent).toBe(`1 ${o.of} 1 ${o.unit}`)
    expect(where()).toBe(w.where('stage', 1, 2))
    expect(rows()).toEqual(['Mob Lasponja'])
    // «mazmorra o zona · Nv. N», lo mismo que la tarjeta de la página.
    expect(row(928).querySelector('.ovo-meta')!.textContent).toBe(
      pageRow(928).querySelector('.sl-soul__m')!.textContent,
    )
    expect(row(928).querySelector('.ovo-meta')!.textContent).toContain('Castillo de Arena')
    // El nivel va aparte, para que la zona larga se corte con «…» y el nivel no.
    expect(row(928).querySelector('.ovo-zone')!.textContent).toBe('Castillo de Arena')
    expect(
      row(928)
        .querySelector('.ovo-lvl')!
        .textContent!.replace(/^[\s·]+/u, ''),
    ).toBe(o.level(20))
    // Sin etiqueta «Jefe» o «Archi» en la fila: lo dicen el filtro y el grupo.
    expect(row(928).textContent).not.toMatch(/Jefe|Archi/)
  })

  it('abre en la etapa que se ve en la página', async () => {
    start()
    await act(async () =>
      document.querySelector<HTMLButtonElement>('[data-sl-view="stage"] [data-sl-at="2"]')!.click(),
    )
    await open()
    expect(titleText()).toBe('Etapa 2 · Archis')
    expect(rows()).toEqual(['Pikopi', 'Arakna Maja', 'Tofu Real'])
  })

  it('‹ › y las flechas pasan de etapa; la página se queda donde estaba', async () => {
    start()
    await open()
    expect(inWindow<HTMLButtonElement>(`[aria-label="${w.prev('stage')}"]`)!.disabled).toBe(true)
    await press(`[aria-label="${w.next('stage')}"]`)
    expect(titleText()).toBe('Etapa 2 · Archis')
    expect(where()).toBe(w.where('stage', 2, 2))
    expect(inWindow<HTMLButtonElement>(`[aria-label="${w.next('stage')}"]`)!.disabled).toBe(true)
    await act(async () =>
      pip.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft', bubbles: true })),
    )
    expect(titleText()).toBe('Etapa 1 · Jefes')
    expect(document.querySelector('.sl-win')!.getAttribute('data-sl-at-stage')).toBe('1')
  })

  it('la casilla marca el alma en la página y, con Premium, sale el contador', async () => {
    start()
    await open()
    const check = row(928).querySelector<HTMLElement>('.ovo-chk')!
    expect(check.getAttribute('aria-label')).toBe(w.have('Mob Lasponja'))
    expect(check.getAttribute('aria-checked')).toBe('false')
    await act(async () => check.click())
    expect(pageBox(928).checked).toBe(true)
    expect(pageRow(928).hasAttribute('data-owned')).toBe(true)
    expect(row(928).hasAttribute('data-owned')).toBe(true)
    expect(inWindow('.ovo-count')!.textContent).toBe(`1 ${o.of} 1 ${o.unit}`)
    expect(row(928).querySelector('.ovo-cnt output')!.textContent).toBe('1')
    expect(pip.activeElement?.getAttribute('aria-label')).toBe(k.more('Mob Lasponja'))
    // Completa la etapa: lo dice la ventana.
    expect(pip.body.textContent).toContain(o.stageComplete('1'))
  })

  it('− y + cuentan en la página; − con una la desmarca', async () => {
    owning({ 928: 2 })
    start()
    await open()
    expect(row(928).querySelector('.ovo-cnt output')!.textContent).toBe('2')
    await press(`.ovo-row[data-soul="928"] [aria-label="${k.more('Mob Lasponja')}"]`)
    expect(pageRow(928).querySelector('[data-sl-cnt] output')!.textContent).toBe('3')
    expect(row(928).querySelector('.ovo-cnt output')!.textContent).toBe('3')
    await press(`.ovo-row[data-soul="928"] [aria-label="${k.less('Mob Lasponja')}"]`)
    await press(`.ovo-row[data-soul="928"] [aria-label="${k.less('Mob Lasponja')}"]`)
    await press(`.ovo-row[data-soul="928"] [aria-label="${k.less('Mob Lasponja')}"]`)
    expect(pageBox(928).checked).toBe(false)
    expect(row(928).querySelector('.ovo-cnt')).toBeNull()
    expect(row(928).querySelector('.ovo-chk')!.getAttribute('aria-checked')).toBe('false')
  })

  it('sin Premium en la página (un personaje que no cuenta), la casilla también desmarca', async () => {
    owning({ 928: 1 })
    start({ premium: false })
    await open()
    expect(row(928).querySelector('.ovo-cnt')).toBeNull()
    const check = row(928).querySelector<HTMLElement>('.ovo-chk')!
    expect(check.getAttribute('aria-checked')).toBe('true')
    await act(async () => check.click())
    expect(pageBox(928).checked).toBe(false)
  })

  it('si la página no lo guarda, la ventana lo dice', async () => {
    start()
    await open()
    // La página se niega (un personaje de solo ver): la casilla no cambia nada.
    const refuse = (event: Event) => event.stopImmediatePropagation()
    window.addEventListener('change', refuse, true)
    await press('.ovo-row[data-soul="928"] .ovo-chk')
    window.removeEventListener('change', refuse, true)
    expect(row(928).hasAttribute('data-owned')).toBe(false)
    expect(pip.body.textContent).toContain(w.notMarked)
  })

  it('lo que se marca en la página sale en la ventana', async () => {
    start()
    await open()
    await act(async () => pageBox(928).click())
    expect(row(928).hasAttribute('data-owned')).toBe(true)
  })

  it('el nombre se copia', async () => {
    start()
    await open()
    await press('.ovo-row[data-soul="928"] .ovo-name')
    expect(writeText).toHaveBeenCalledWith('Mob Lasponja')
    expect(pip.body.textContent).toContain(s.copied('Mob Lasponja'))
  })

  describe('los ajustes, los mismos que en la página', () => {
    it('Jefes y Archis filtran en las dos', async () => {
      start()
      await open()
      await press(`[aria-label="${g.open}"]`)
      expect(allInWindow('.ovset legend').map((one) => one.textContent)).toEqual([
        w.view,
        w.souls,
        g.size,
        g.mode,
      ])
      await pick(o.types.archi)
      expect(document.querySelector('[data-sl-type="archi"]')!.getAttribute('aria-pressed')).toBe(
        'true',
      )
      expect(titleText()).toBe('Etapa 2 · Archis')
      expect(rows()).toEqual(['Pikopi', 'Arakna Maja'])
      expect(where()).toBe(w.where('stage', 1, 1))
    })

    it('«Ocultar las que tengo» oculta en las dos, y lo recién marcado se va después', async () => {
      vi.useFakeTimers({ shouldAdvanceTime: true })
      owning({ 500: 1 })
      start()
      await open()
      await press(`[aria-label="${w.next('stage')}"]`)
      await press(`[aria-label="${g.open}"]`)
      await act(async () => inWindow<HTMLInputElement>('.ovo-tog input')!.click())
      expect(document.querySelector<HTMLInputElement>('[data-sl-hide]')!.checked).toBe(true)
      expect(inWindow<HTMLInputElement>('.ovo-tog input')!.checked).toBe(true)
      expect(rows()).toEqual(['Arakna Maja', 'Tofu Real'])
      await press(`[aria-label="${g.close}"]`)
      await press('.ovo-row[data-soul="501"] .ovo-chk')
      expect(rows()).toEqual(['Arakna Maja', 'Tofu Real'])
      await act(async () => vi.advanceTimersByTime(1000))
      expect(rows()).toEqual(['Tofu Real'])
    })

    it('con todas, la etapa dice que ya se tienen', async () => {
      owning({ 928: 1 })
      start()
      document.querySelector<HTMLInputElement>('[data-sl-hide]')!.click()
      await open()
      expect(rows()).toEqual([])
      expect(inWindow('.ovo-empty')!.textContent).toBe(o.stageOwned('1'))
    })

    it('«Por región» enseña las regiones, con sus grupos', async () => {
      owning({ 500: 1 })
      start({ regions: true })
      await open()
      await press(`[aria-label="${g.open}"]`)
      await pick(o.byRegion)
      expect(document.querySelector('.sl-win')!.getAttribute('data-sl-shown')).toBe('region')
      // Las dos tienen dos almas: van por su nombre. Primero los jefes, después los archis.
      expect(titleText()).toBe('Amakna')
      expect(where()).toBe(w.where('region', 1, 2))
      expect(allInWindow('.ovo-group').map((one) => one.textContent)).toEqual([
        `Bosque${o.groupCount(0, 1)}`,
        `Bosque${o.groupCount(1, 1)}`,
      ])
      expect(rows()).toEqual(['Tofu Real', 'Pikopi'])
      expect(row(502).querySelector('.ovo-meta')!.textContent).toBe(o.level(30))
      await press(`[aria-label="${g.close}"]`)
      await press(`[aria-label="${w.next('region')}"]`)
      expect(titleText()).toBe('Astrub')
      expect(rows()).toEqual(['Mob Lasponja', 'Arakna Maja'])
    })

    it('sin la vista por región en la página, la pide la isla y la ventana la enseña al llegar', async () => {
      const region = renderToStaticMarkup(<SoulsRegionView view={view} />)
      const fetchMock = vi.fn(async () => new Response(region))
      vi.stubGlobal('fetch', fetchMock)
      start()
      await open()
      await press(`[aria-label="${g.open}"]`)
      await pick(o.byRegion)
      expect(fetchMock).toHaveBeenCalledWith('/api/regiones/lista-ocre', expect.anything())
      await vi.waitFor(() => expect(titleText()).toBe('Amakna'))
      expect(rows()).toEqual(['Tofu Real', 'Pikopi'])
    })
  })

  describe('la lupa', () => {
    const type = async (text: string) =>
      act(async () => {
        const input = inWindow<HTMLInputElement>('.ovs input')!
        const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!
        set.call(input, text)
        input.dispatchEvent(new Event('input', { bubbles: true }))
      })
    const key = async (name: string) =>
      act(async () =>
        inWindow('.ovs input')!.dispatchEvent(
          new KeyboardEvent('keydown', { key: name, bubbles: true }),
        ),
      )

    it('busca por nombre, zona o nivel, y lleva al alma en su etapa', async () => {
      start()
      await open()
      await press(`[aria-label="${w.search}"]`)
      expect(pip.activeElement).toBe(inWindow('.ovs input'))
      expect(inWindow('.ovs__hint')!.textContent).toBe(w.hint)
      await type('pik')
      expect(
        allInWindow('.ovs__list li').map((one) => one.querySelector('.ovs__name')!.textContent),
      ).toEqual(['Pikopi'])
      expect(inWindow('.ovs__list mark')!.textContent).toBe('Pik')
      expect(inWindow('.ovs__list .ovs__meta')!.textContent).toBe(
        `Etapa 2 · Archis · ${pageRow(500).querySelector('.sl-soul__m')!.textContent}`,
      )
      expect(inWindow('.ovs__list .ovs__meta .ovo-lvl')!.textContent!.replace(/^[\s·]+/u, '')).toBe(
        o.level(55),
      )
      await type('12')
      expect(allInWindow('.ovs__name').map((one) => one.textContent)).toEqual(['Arakna Maja'])
      await type('xyz')
      expect(inWindow('.ovs__status')!.textContent).toBe(w.none('xyz'))
      await type('amakna')
      expect(allInWindow('.ovs__name').map((one) => one.textContent)).toEqual([
        'Pikopi',
        'Tofu Real',
      ])
      await key('ArrowDown')
      await key('Enter')
      expect(inWindow('.ovs')).toBeNull()
      expect(titleText()).toBe('Etapa 2 · Archis')
      expect(row(502).hasAttribute('data-flash')).toBe(true)
      expect(pip.activeElement).toBe(row(502).querySelector('.ovo-chk'))
    })

    it('Escape la cierra y el foco vuelve a la lupa', async () => {
      start()
      await open()
      await press(`[aria-label="${w.search}"]`)
      await key('Escape')
      await vi.waitFor(() => expect(inWindow('.ovs')).toBeNull())
      expect(pip.activeElement?.getAttribute('aria-label')).toBe(w.search)
    })
  })
})

// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'

import { GuideSteps } from '@/components/game/GuideBody'
import { NextQuestCard } from '@/components/game/NextQuestCard'
import { QuestEnd } from '@/components/game/QuestEnd'
import { QuestDoneControl } from '@/components/game/QuestDone'
import { GuideOverlay } from '@/components/game/overlay/GuideOverlay'
import { OVERLAY_SIZE } from '@/components/game/overlay/open-window'
import {
  overlayStepKey,
  readGuide,
  savedStep,
  saveStep,
} from '@/components/game/overlay/read-guide'
import {
  bigSize,
  SHOT_FRAME,
  SHOT_GAP,
  SHOT_WINDOW,
  shotPlacement,
} from '@/components/game/overlay/shot-window'
import { overlayButtonStrings as opener } from '@/components/game/overlay/button-strings'
import { overlaySettingsStrings as o, overlayStrings as s } from '@/components/game/overlay/strings'
import { CHARACTER_EVENT } from '@/lib/browser-storage/keys'
import { writeCharacters } from '@/lib/checklists/progress/character'
import { isQuestDone } from '@/lib/checklists/progress/quest-done'
import { readProgress } from '@/lib/checklists/progress/store'
import type { GuideStep, RichTextState } from '@/lib/guides/page'

// PREM-5 (cuentas-premium S8, L124): «Encima del juego», la guía de /compacto en una ventana
// pequeña encima del juego, un paso a la vez.

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

const paragraph = (value: string) =>
  ({
    root: {
      type: 'root',
      format: '',
      indent: 0,
      version: 1,
      direction: 'ltr',
      children: [
        { type: 'paragraph', version: 1, children: [{ type: 'text', text: value, version: 1 }] },
      ],
    },
  }) as unknown as RichTextState

const shot = (key: string, coordinates?: { x: number; y: number }) => ({
  kind: 'image' as const,
  key,
  image: { src: `/img/${key}.webp`, width: 800, height: 470 },
  alt: `Captura ${key}`,
  priority: false,
  ...(coordinates && { coordinates }),
})

const steps: GuideStep[] = [
  {
    key: 'p1',
    blocks: [
      { kind: 'richText', key: 't1', content: paragraph('Habla con Oto Mustam.') },
      shot('a', { x: 2, y: -3 }),
      shot('b'),
    ],
  },
  {
    key: 'p2',
    blocks: [{ kind: 'richText', key: 't2', content: paragraph('Vuelve a la forja.') }],
  },
]

/** La página de /compacto tal como la pinta el servidor: Necesitarás y los pasos plegados. */
const pageHtml = () =>
  `<ul class="needs__items"><li class="row copyhost"><span class="well"><img src="/icons/hierro.webp" alt=""></span><span><b>2 ×</b> <span class="copyname" data-copy="Hierro">Hierro</span></span></li></ul>` +
  renderToStaticMarkup(<GuideSteps steps={steps} foldShots />)

// En la web baja al acercarse al botón, antes del clic.
beforeAll(async () => void (await import('@/components/game/overlay/guide-window')))

describe('el tamaño de la ventana con una captura grande', () => {
  it('la captura a su proporción, hasta el 70 % de la pantalla y 1280×860', () => {
    const ratio = 800 / 470
    for (const screen of [
      { width: 1920, height: 1040 },
      { width: 2560, height: 1400 },
      { width: 1366, height: 728 },
    ]) {
      const { width, height } = bigSize(ratio, screen)
      expect(width).toBeLessThanOrEqual(Math.min(1280, screen.width * 0.7))
      expect(height).toBeLessThanOrEqual(Math.min(860, screen.height * 0.7))
      // Sin el relleno del visor (0.5rem por lado), la proporción de la captura.
      expect((width - 16) / (height - 16)).toBeCloseTo(ratio, 1)
    }
  })

  it('una captura alta crece a lo alto', () => {
    const { width, height } = bigSize(0.75, { width: 1920, height: 1040 })
    expect(height).toBeGreaterThan(width)
  })
})

describe('dónde se abre la ventana de la captura', () => {
  const screen = { left: 0, top: 0, width: 1920, height: 1040 }
  const size = { width: 900, height: 560 }

  it('a la izquierda de la pequeña, a ras de su borde de abajo', () => {
    const overlay = { left: 1580, top: 500, width: 320, height: 470 }
    expect(shotPlacement(overlay, size, screen)).toEqual({
      left: 1580 - SHOT_GAP - 900,
      top: 500 + 470 - 560,
    })
  })

  it('a su derecha si a la izquierda no cabe', () => {
    const overlay = { left: 40, top: 300, width: 320, height: 470 }
    expect(shotPlacement(overlay, size, screen).left).toBe(40 + 320 + SHOT_GAP)
  })

  it('centrada sobre ella si no cabe a ningún lado, y siempre dentro de la pantalla', () => {
    const overlay = { left: 700, top: 0, width: 320, height: 470 }
    expect(shotPlacement(overlay, size, screen)).toEqual({ left: 700 + 160 - 450, top: 0 })
    // Sin sitio a ningún lado y pegada al borde: no se sale.
    const edge = { left: 0, top: 900, width: 320, height: 470 }
    expect(shotPlacement(edge, { width: 1900, height: 560 }, screen)).toEqual({
      left: 0,
      top: 1040 - 560,
    })
  })

  it('en la segunda pantalla cuenta desde su esquina', () => {
    const second = { left: 1920, top: 0, width: 1920, height: 1040 }
    const overlay = { left: 1940, top: 100, width: 320, height: 470 }
    expect(shotPlacement(overlay, size, second).left).toBe(1940 + 320 + SHOT_GAP)
  })
})

describe('lo que la ventana lee de la página', () => {
  beforeEach(() => {
    document.body.innerHTML = pageHtml()
  })

  it('cada paso sin sus capturas, que van aparte con su URL absoluta', () => {
    const guide = readGuide(document)
    expect(guide.steps).toHaveLength(2)
    const [first, second] = guide.steps
    expect(first!.html).toContain('Habla con Oto Mustam.')
    expect(first!.html).not.toMatch(/<details|class="figs/)
    expect(first!.shots).toHaveLength(2)
    expect(first!.shots[0]!.full).toMatch(/^https?:\/\/[^/]+\/img\/a\.webp$/)
    expect(second!.html).toContain('Vuelve a la forja.')
    expect(second!.shots).toEqual([])
  })

  it('la coordenada que iba sobre una captura se queda en el texto y copia su /travel', () => {
    const [first] = readGuide(document).steps
    expect(first!.html).toMatch(/class="ov__coords".*data-copy="\/travel 2,-3"/s)
  })

  it('Necesitarás, con sus iconos en URL absolutas', () => {
    const { needs } = readGuide(document)
    expect(needs).toHaveLength(1)
    expect(needs[0]).toContain('data-copy="Hierro"')
    expect(needs[0]).toMatch(/src="https?:\/\/[^/]+\/icons\/hierro\.webp"/)
  })
})

describe('el paso guardado de cada guía', () => {
  const store = (value: string | null) => () => ({ getItem: () => value })

  it('vuelve al paso en el que se quedó, dentro de la guía', () => {
    expect(savedStep(store('{"ana":1}'), 'g', 'ana', 3)).toBe(1)
    expect(savedStep(store('{"ana":7}'), 'g', 'ana', 3)).toBe(2)
  })

  it('sin nada guardado, o con algo que no es un paso, empieza en el primero', () => {
    for (const saved of [null, 'x', '-2', '[]', '{"ana":"1"}', '{"ana":-2}', '{"ana":1.5}'])
      expect(savedStep(store(saved), 'g', 'ana', 3), String(saved)).toBe(0)
    // En modo privado estricto ya leer el almacenamiento lanza.
    const blocked = () => {
      throw new Error('bloqueado')
    }
    expect(savedStep(blocked, 'g', 'ana', 3)).toBe(0)
    expect(() => saveStep(blocked, 'g', 'ana', 1)).not.toThrow()
  })

  it('cada personaje tiene el suyo: quien no la empezó, en el primero', () => {
    saveStep(() => localStorage, 'g', 'ana', 2)
    expect(savedStep(() => localStorage, 'g', 'beto', 3)).toBe(0)
    saveStep(() => localStorage, 'g', 'beto', 1)
    expect(savedStep(() => localStorage, 'g', 'ana', 3)).toBe(2)
    expect(savedStep(() => localStorage, 'g', 'beto', 3)).toBe(1)
  })

  it('el de antes, sin personaje, vale hasta que uno avanza; en el último paso, no', () => {
    localStorage.setItem(overlayStepKey('g'), '1')
    expect(savedStep(() => localStorage, 'g', 'ana', 3)).toBe(1)
    saveStep(() => localStorage, 'g', 'ana', 2)
    expect(savedStep(() => localStorage, 'g', 'ana', 3)).toBe(2)
    expect(savedStep(() => localStorage, 'g', 'beto', 3)).toBe(0)
    // Una guía acabada, no se sabe con quién: es lo que vio quien avisó.
    expect(savedStep(store('2'), 'g', 'ana', 3)).toBe(0)
    expect(savedStep(store('2'), 'g', '', 3)).toBe(2)
  })
})

describe('«Encima del juego» en /compacto', () => {
  const slug = 'un-hierro-particular'
  let host: HTMLDivElement
  let root: Root
  let listeners: Map<string, () => void>
  let pip: Document
  let fakeWin: Window
  let writeText: ReturnType<typeof vi.fn>
  let shotDoc: Document
  let shotWin: Window

  beforeEach(() => {
    localStorage.clear()
    document.body.innerHTML = pageHtml()
    host = document.createElement('div')
    document.body.append(host)
    root = createRoot(host)
    pip = document.implementation.createHTMLDocument('')
    listeners = new Map()
    writeText = vi.fn(async () => {})
    shotDoc = document.implementation.createHTMLDocument('')
    shotWin = {
      document: shotDoc,
      closed: false,
      focus: vi.fn(),
      close: vi.fn(),
      // Abierta con la primera captura (800×470): el contenido y su barra de 67px.
      innerWidth: 1227,
      innerHeight: 727,
      outerWidth: 1227,
      outerHeight: 794,
      resizeTo: vi.fn(),
      moveTo: vi.fn(),
    } as unknown as Window
    fakeWin = {
      document: pip,
      closed: false,
      focus: vi.fn(),
      close: vi.fn(),
      addEventListener: (type: string, fn: () => void) => listeners.set(type, fn),
      removeEventListener: (type: string) => listeners.delete(type),
      navigator: { clipboard: { writeText } },
      localStorage,
      // La ventana de 320×440 con su marco, en la esquina de arriba a la derecha de la pantalla.
      innerWidth: 320,
      innerHeight: 440,
      outerWidth: 320,
      outerHeight: 470,
      screenX: 1580,
      screenY: 40,
      screen: { availLeft: 0, availTop: 0, availWidth: 1920, availHeight: 1040 },
      resizeTo: vi.fn(),
      moveTo: vi.fn(),
      open: vi.fn(() => shotWin),
    } as unknown as Window
  })

  afterEach(() => {
    act(() => root.unmount())
    delete (window as { documentPictureInPicture?: unknown }).documentPictureInPicture
    vi.restoreAllMocks()
    vi.unstubAllGlobals()
  })

  const button = () => host.querySelector<HTMLButtonElement>('.enc-open')!
  const inWindow = (selector: string) => pip.querySelector<HTMLElement>(selector)
  const marked = () =>
    [...document.querySelectorAll<HTMLElement>('.qstep')].map(
      (row) => row.dataset.overlayHere ?? '',
    )

  async function openWithPip() {
    const requestWindow = vi.fn(async () => fakeWin)
    ;(window as { documentPictureInPicture?: unknown }).documentPictureInPicture = { requestWindow }
    await act(async () => root.render(<GuideOverlay slug={slug} title="Un hierro particular" />))
    await act(async () => button().click())
    return requestWindow
  }

  it('abre una ventana pequeña que se queda encima, con el primer paso', async () => {
    const requestWindow = await openWithPip()
    expect(requestWindow).toHaveBeenCalledWith({ width: 320, height: 440 })
    expect(OVERLAY_SIZE.width * OVERLAY_SIZE.height).toBeLessThan(380 * 640)
    expect(pip.title).toBe(opener.windowTitle('Un hierro particular'))
    expect(pip.documentElement.classList.contains('ov-doc')).toBe(true)
    expect(inWindow('.ov__where')!.textContent).toBe(s.step(1, 2))
    expect(inWindow('.ov__text')!.textContent).toContain('Habla con Oto Mustam.')
    expect(inWindow('.ov__warn')).toBeNull()
    expect(marked()).toEqual([s.here, ''])
    expect(button().dataset.open).toBe('')
  })

  it('«Siguiente» y las flechas cambian de paso, lo guardan y lo marcan en la página', async () => {
    await openWithPip()
    await act(async () => inWindow('.ov__next')!.click())
    expect(inWindow('.ov__where')!.textContent).toBe(s.step(2, 2))
    expect(inWindow('.ov__text')!.textContent).toContain('Vuelve a la forja.')
    expect(savedStep(() => localStorage, slug, '', 2)).toBe(1)
    expect(marked()).toEqual(['', s.here])
    expect(document.querySelectorAll('.qstep')[1]!.getAttribute('aria-current')).toBe('step')
    const next = inWindow('.ov__next') as HTMLButtonElement
    expect(next.disabled).toBe(true)
    expect(next.textContent).toBe(s.last)

    await act(async () => {
      pip.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft', bubbles: true }))
    })
    expect(inWindow('.ov__where')!.textContent).toBe(s.step(1, 2))
    expect((inWindow('.ov__prev') as HTMLButtonElement).disabled).toBe(true)
  })

  it('empieza por donde iba el personaje activo, no otro, y lo sigue si se cambia', async () => {
    const one = (id: string) => ({ id, name: id, server: null, head: null, readOnly: false })
    const play = (active: string) =>
      writeCharacters(localStorage, { v: 1, active, list: [one('ana'), one('beto')] })
    saveStep(() => localStorage, slug, 'ana', 1)
    play('beto')
    await openWithPip()
    expect(inWindow('.ov__where')!.textContent).toBe(s.step(1, 2))

    await act(async () => play('ana'))
    expect(inWindow('.ov__where')!.textContent).toBe(s.step(2, 2))
    await act(async () => inWindow('.ov__prev')!.click())
    expect(savedStep(() => localStorage, slug, 'ana', 2)).toBe(0)

    // Un aviso sin cambio de personaje no mueve la ventana.
    await act(async () => inWindow('.ov__next')!.click())
    localStorage.removeItem(overlayStepKey(slug))
    await act(async () => window.dispatchEvent(new Event(CHARACTER_EVENT)))
    expect(inWindow('.ov__where')!.textContent).toBe(s.step(2, 2))
  })

  it('cada fila de Necesitarás contiene la capa que copia su objeto: sin ella, taparía la ventana', async () => {
    await openWithPip()
    const [row] = pip.querySelectorAll('.ov__needs li')
    expect(row!.classList.contains('copyhost')).toBe(true)
    await act(async () => inWindow('.ov__needs [data-copy]')!.click())
    expect(writeText).toHaveBeenCalledWith('Hierro')
  })

  // ---------- Los ajustes (el engranaje) ----------
  const settingsKey = 'ta-encima-ajustes'
  const save = (value: object) => localStorage.setItem(settingsKey, JSON.stringify(value))
  const gear = () => inWindow(`button[aria-label="${o.open}"]`) as HTMLButtonElement
  const option = (label: string) =>
    [...pip.querySelectorAll('.ovset label')]
      .find((one) => one.textContent === label)!
      .querySelector('input')!
  const press = (key: string) =>
    act(async () => {
      pip.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true }))
    })

  it('de fábrica: capturas ocultas, letra mediana y el modo de la web', async () => {
    await openWithPip()
    expect(inWindow('.ov')!.dataset.size).toBe('2')
    expect(inWindow('.ov__shots')).toBeNull()
    await act(async () => gear().click())
    expect(inWindow('.ovset')!.getAttribute('role')).toBe('dialog')
    for (const label of [o.shotsOptions.hidden, o.sizeOptions[2], o.modeOptions.page]) {
      expect(option(label).checked).toBe(true)
    }
    // Lo de «Al marcar Hecha» es de la checklist.
    expect(inWindow('.ovset')!.textContent).not.toContain(o.after)
  })

  it('escoger capturas las abre al momento, se guarda, y cada paso se puede ocultar a mano', async () => {
    await openWithPip()
    await act(async () => gear().click())
    await act(async () => option(o.shotsOptions.wide).click())
    expect(inWindow('.ov__shots')!.dataset.wide).toBe('')
    // Con sus medidas: guardan el sitio mientras baja la captura.
    const [img] = pip.querySelectorAll('.ov__shots img')
    expect([img!.getAttribute('width'), img!.getAttribute('height')]).toEqual(['800', '470'])
    expect(JSON.parse(localStorage.getItem(settingsKey)!)).toEqual({
      shots: 'wide',
      size: '2',
      mode: 'page',
      after: 'next',
    })
    await act(async () => option(o.shotsOptions.small).click())
    expect(inWindow('.ov__shots')!.dataset.wide).toBeUndefined()

    await act(async () => inWindow('.ov__shots-btn')!.click())
    expect(inWindow('.ov__shots')).toBeNull()
    // Lo de a mano es de ese paso: al volver a él, otra vez lo que dice el ajuste.
    await press('Escape')
    await press('ArrowRight')
    await press('ArrowLeft')
    expect(inWindow('.ov__shots')).not.toBeNull()
  })

  it('la siguiente ventana se abre con lo guardado, también la letra que se escogió con «Aa»', async () => {
    save({ shots: 'small', mode: 'light' })
    localStorage.setItem('ta-encima:tamano', '3')
    await openWithPip()
    expect(inWindow('.ov')!.dataset.size).toBe('3')
    expect(inWindow('.ov__shots')).not.toBeNull()
    expect(pip.documentElement.dataset.mode).toBe('light')
  })

  it('con algo guardado que no se entiende, lo de fábrica', async () => {
    localStorage.setItem(settingsKey, '{"shots":"todas","size":9')
    await openWithPip()
    expect(inWindow('.ov')!.dataset.size).toBe('2')
    expect(inWindow('.ov__shots')).toBeNull()
  })

  it('sin almacenamiento, el ajuste vale mientras la página esté abierta', async () => {
    await openWithPip()
    const full = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('bloqueado')
    })
    await act(async () => gear().click())
    await act(async () => option(o.sizeOptions[3]).click())
    expect(inWindow('.ov')!.dataset.size).toBe('3')
    full.mockRestore()
    // La siguiente prueba empieza de cero: al volver a poder guardar, manda lo guardado.
    await act(async () => option(o.sizeOptions[1]).click())
    expect(inWindow('.ov')!.dataset.size).toBe('1')
  })

  it('el modo de la ventana puede ser siempre uno, aunque la página cambie; «Como la web» la sigue', async () => {
    const page = document.documentElement
    page.dataset.mode = 'dark'
    page.style.colorScheme = 'dark'
    await openWithPip()
    expect(pip.documentElement.dataset.mode).toBe('dark')
    await act(async () => gear().click())
    await act(async () => option(o.modeOptions.light).click())
    expect(pip.documentElement.dataset.mode).toBe('light')
    expect(pip.documentElement.style.colorScheme).toBe('light')

    // La página cambia de tema: la ventana lo copia y conserva su modo.
    await act(async () => {
      page.dataset.theme = 'bonta'
    })
    await vi.waitFor(() => expect(pip.documentElement.dataset.theme).toBe('bonta'))
    expect(pip.documentElement.dataset.mode).toBe('light')

    await act(async () => option(o.modeOptions.page).click())
    expect(pip.documentElement.dataset.mode).toBe('dark')
    delete page.dataset.mode
    delete page.dataset.theme
    page.removeAttribute('style')
  })

  it('con los ajustes abiertos las flechas no cambian de paso, y Escape los cierra', async () => {
    await openWithPip()
    await act(async () => gear().click())
    expect(gear().getAttribute('aria-expanded')).toBe('true')
    await press('ArrowRight')
    expect(inWindow('.ov__where')!.textContent).toBe(s.step(1, 2))
    await press('Escape')
    expect(gear().getAttribute('aria-expanded')).toBe('false')
    await vi.waitFor(() => expect(inWindow('.ovset')).toBeNull())
    await press('ArrowRight')
    expect(inWindow('.ov__where')!.textContent).toBe(s.step(2, 2))
  })

  it('con los ajustes abiertos, lo que tapan no responde; al cerrarlos, el foco vuelve al engranaje', async () => {
    await openWithPip()
    const under = () => [...inWindow('.ov')!.children].filter((one) => !one.matches('.ovset'))
    await act(async () => gear().click())
    expect(under().filter((one) => !one.hasAttribute('inert'))).toEqual([])
    // El foco vuelve en cuanto el panel empieza a irse: para entonces ya no puede estar inerte.
    let inert: boolean | undefined
    gear().addEventListener('focus', () => (inert = Boolean(gear().closest('[inert]'))))
    await press('Escape')
    expect(inert).toBe(false)
    expect(under().filter((one) => one.hasAttribute('inert'))).toEqual([])
  })

  // ---------- Minimizar (Discord, 2026-12-27: en combate la ventana estorba) ----------
  /** La ventana cambia de alto: con `resizeTo`, o arrastrando su borde. */
  const setHeight = (inner: number) =>
    act(async () => {
      Object.assign(fakeWin, { innerHeight: inner, outerHeight: inner + 30 })
      listeners.get('resize')?.()
    })
  const minimize = () => inWindow(`button[aria-label="${s.minimize}"]`)
  const restore = () => inWindow(`button[aria-label="${s.restore}"]`)
  const letItResize = () =>
    vi.mocked(fakeWin.resizeTo).mockImplementation((width, height) => {
      Object.assign(fakeWin, { innerWidth: width, innerHeight: height! - 30, outerHeight: height })
      listeners.get('resize')?.()
    })

  it('«Minimizar» deja solo la cabecera, con su paso, y el mismo botón la devuelve a su alto', async () => {
    await openWithPip()
    await act(async () => inWindow('.ov__next')!.click())
    await setHeight(600)
    letItResize()
    expect(inWindow('.ov')!.dataset.min).toBeUndefined()
    const header = inWindow('.ov__top')!
    Object.defineProperty(header, 'offsetHeight', { value: 62 })
    const button = minimize()!
    await act(async () => button.click())
    // El alto de la cabecera y el marco de la ventana (30px); el ancho no cambia.
    expect(fakeWin.resizeTo).toHaveBeenLastCalledWith(320, 92)
    expect(inWindow('.ov')!.dataset.min).toBe('')
    expect(inWindow('.ov__where')!.textContent).toBe(s.step(2, 2))
    // Los ajustes no caben: su botón no sale. El de agrandar es el mismo, y no pierde el foco.
    expect(gear()).toBeNull()
    expect(restore()).toBe(button)

    await act(async () => button.click())
    expect(fakeWin.resizeTo).toHaveBeenLastCalledWith(320, 630)
    expect(inWindow('.ov')!.dataset.min).toBeUndefined()
    expect(gear()).not.toBeNull()
  })

  it('encogida a mano también queda minimizada, y «Agrandar» la abre a su alto de siempre', async () => {
    await openWithPip()
    letItResize()
    await setHeight(70)
    expect(inWindow('.ov')!.dataset.min).toBe('')
    await act(async () => restore()!.click())
    expect(fakeWin.resizeTo).toHaveBeenLastCalledWith(320, OVERLAY_SIZE.height + 30)
    // Estirada a mano, deja de estarlo.
    await setHeight(70)
    await setHeight(300)
    expect(inWindow('.ov')!.dataset.min).toBeUndefined()
  })

  it('si el navegador no deja cambiar su tamaño, la ventana se queda como estaba', async () => {
    await openWithPip()
    vi.mocked(fakeWin.resizeTo).mockImplementation(() => {
      throw new DOMException('resizeTo() requires user activation', 'NotAllowedError')
    })
    await act(async () => minimize()!.click())
    expect(inWindow('.ov')!.dataset.min).toBeUndefined()
    expect(inWindow('.ov__text')).not.toBeNull()
  })

  // ---------- «Marcar como hecha» en el último paso ----------
  /** El botón del final de la guía, con la isla en pequeño: marca salvo que no pueda. */
  async function withQuest({ who = 'Lin', saves = true } = {}) {
    const end = document.createElement('div')
    end.innerHTML = renderToStaticMarkup(<QuestDoneControl id={7} />)
    document.body.append(end)
    const pageButton = end.querySelector<HTMLButtonElement>('.qd__btn--on')!
    pageButton.addEventListener('click', () => {
      if (!saves) return
      const on = pageButton.getAttribute('aria-pressed') !== 'true'
      pageButton.setAttribute('aria-pressed', String(on))
    })
    await openWithPip()
    await act(async () => inWindow('.ov__next')!.click())
    const wake = () =>
      act(async () => {
        pageButton.disabled = false
        const chip = end.querySelector<HTMLElement>('.qd__who')!
        chip.hidden = !who
        chip.innerHTML = who && `<img alt=""><span>${who}</span>`
      })
    return { pageButton, wake }
  }
  const markButton = () => inWindow('.ov__done') as HTMLButtonElement
  const toast = () => inWindow('.toast[data-visible]')!.textContent

  it('el último paso marca la misión en la página, y la deshace', async () => {
    const { pageButton, wake } = await withQuest()
    // Hasta que la isla de la página sabe con qué personaje, no se puede pulsar.
    expect(markButton().textContent).toBe(s.markDone)
    expect(markButton().disabled).toBe(true)
    await wake()
    await vi.waitFor(() => expect(markButton().disabled).toBe(false))

    await act(async () => markButton().click())
    expect(pageButton.getAttribute('aria-pressed')).toBe('true')
    expect(toast()).toBe(s.doneFor('Lin'))
    await vi.waitFor(() => expect(markButton().textContent).toBe(s.undo))
    expect(markButton().getAttribute('aria-pressed')).toBe('true')
    expect(inWindow('.ov__where')!.textContent).toBe(`${s.step(2, 2)} · ${s.isDone}`)

    await act(async () => markButton().click())
    expect(pageButton.getAttribute('aria-pressed')).toBe('false')
    expect(toast()).toBe(s.undoneFor('Lin'))
    await vi.waitFor(() => expect(markButton().textContent).toBe(s.markDone))
  })

  it('sin personaje sincronizado, el aviso no nombra a nadie', async () => {
    const { wake } = await withQuest({ who: '' })
    await wake()
    await vi.waitFor(() => expect(markButton().disabled).toBe(false))
    await act(async () => markButton().click())
    expect(toast()).toBe('Misión hecha')
  })

  it('si la página no la pudo guardar, la ventana lo dice y no la da por hecha', async () => {
    const { wake } = await withQuest({ saves: false })
    await wake()
    await vi.waitFor(() => expect(markButton().disabled).toBe(false))
    await act(async () => markButton().click())
    expect(toast()).toBe(s.notMarked)
    expect(markButton().textContent).toBe(s.markDone)
  })

  // ---------- La siguiente misión del logro ----------
  const nextCard = (title: string, href: string) =>
    renderToStaticMarkup(
      <NextQuestCard
        card={{ title, href, level: 35, npc: 'Aisling', coordinates: { x: 7, y: -19 } }}
      />,
    )
  const RATS = 'Verdaderas ratas de biblioteca'
  /** La página de la siguiente guía: la misma con otros pasos, su misión (la 9) y otra detrás. */
  const nextPage = () =>
    pageHtml().replace('Habla con Oto Mustam.', 'Baja a la alcantarilla.') +
    renderToStaticMarkup(
      <QuestEnd
        id={9}
        ending={{ next: { kind: 'quest', card: { title: 'La tercera', href: '/la-tercera' } } }}
      />,
    )
  const answer = (html: string, ok = true) => ({
    ok,
    status: ok ? 200 : 500,
    text: async () => html,
  })
  const goNext = () => inWindow('.ov__go') as HTMLButtonElement

  /** La ventana en el último paso de una guía con siguiente misión; `fetch` da su página. */
  async function atLastStep(fetched: () => Promise<unknown>) {
    vi.stubGlobal('fetch', vi.fn(fetched))
    document.body.insertAdjacentHTML('beforeend', nextCard(RATS, '/verdaderas-ratas'))
    await openWithPip()
    expect(goNext()).toBeNull()
    expect(inWindow('.ov__nextq')).toBeNull()
    await act(async () => inWindow('.ov__next')!.click())
  }

  it('el último paso dice cuál es la siguiente misión, y al pulsarla sigue en la misma ventana', async () => {
    await atLastStep(async () => answer(nextPage()))
    const card = inWindow('.ov__nextq')!
    expect(card.textContent).toContain(s.nextQuest)
    expect(card.textContent).toContain(RATS)
    expect(card.textContent).toContain('Nivel 35. Te la da Aisling [7,-19] al terminar esta.')

    await act(async () => card.click())
    expect(vi.mocked(fetch).mock.calls[0]![0]).toMatch(/\/verdaderas-ratas$/)
    expect(inWindow('.ov__title')!.textContent).toBe(RATS)
    expect(pip.title).toBe(opener.windowTitle(RATS))
    expect(inWindow('.ov__where')!.textContent).toBe(s.step(1, 2))
    expect(inWindow('.ov__text')!.textContent).toContain('Baja a la alcantarilla.')
    expect(fakeWin.close).not.toHaveBeenCalled()
    // La página sigue siendo la de la otra guía: ninguno de sus pasos está en la ventana.
    expect(marked()).toEqual(['', ''])

    // Su paso se guarda en su guía, no en la de la página.
    await act(async () => inWindow('.ov__next')!.click())
    expect(savedStep(() => localStorage, 'verdaderas-ratas', '', 2)).toBe(1)
    expect(inWindow('.ov__nextq')!.textContent).toContain('La tercera')
  })

  it('la última misión de un logro lleva a otro logro, que la ventana no ofrece como guía', () => {
    const next = { kind: 'achievement', title: 'Un paso más', href: '/un-paso-mas' } as const
    const root = document.createElement('div')
    root.innerHTML = renderToStaticMarkup(<QuestEnd id={9} ending={{ next }} />)
    expect(root.querySelector('.fin__next')).not.toBeNull()
    expect(readGuide(root).next).toBeNull()
  })

  it('«Anterior» en el primer paso de la siguiente vuelve al último de la que se dejó', async () => {
    await atLastStep(async () => answer(nextPage()))
    await act(async () => goNext().click())
    const prev = inWindow('.ov__prev') as HTMLButtonElement
    expect(prev.disabled).toBe(false)
    await act(async () => prev.click())
    expect(inWindow('.ov__title')!.textContent).toBe('Un hierro particular')
    expect(pip.title).toBe(opener.windowTitle('Un hierro particular'))
    expect(inWindow('.ov__where')!.textContent).toBe(s.step(2, 2))
    expect(marked()).toEqual(['', s.here])
  })

  it('la siguiente se marca hecha desde la ventana, con el personaje activo, y se deshace', async () => {
    writeCharacters(localStorage, {
      v: 1,
      active: 'ana',
      list: [{ id: 'ana', name: 'Ana', server: null, head: null, readOnly: false }],
    })
    const isDone = () => isQuestDone(readProgress(localStorage), 9)
    await atLastStep(async () => answer(nextPage()))
    await act(async () => goNext().click())
    await act(async () => inWindow('.ov__next')!.click())
    expect(markButton().disabled).toBe(false)
    await act(async () => markButton().click())
    expect(isDone()).toBe(true)
    expect(toast()).toBe(s.doneFor('Ana'))
    expect(markButton().textContent).toBe(s.undo)
    expect(inWindow('.ov__where')!.textContent).toBe(`${s.step(2, 2)} · ${s.isDone}`)
    await act(async () => markButton().click())
    expect(isDone()).toBe(false)
    expect(markButton().textContent).toBe(s.markDone)
  })

  it('si la siguiente guía no llega, lo dice y se queda donde estaba, para probar otra vez', async () => {
    let ok = false
    await atLastStep(async () => answer(nextPage(), ok))
    await act(async () => goNext().click())
    expect(toast()).toBe(s.nextFailed)
    expect(inWindow('.ov__title')!.textContent).toBe('Un hierro particular')
    expect(goNext().disabled).toBe(false)
    ok = true
    await act(async () => goNext().click())
    expect(inWindow('.ov__title')!.textContent).toBe(RATS)
  })

  it('si la siguiente guía no va por pasos, lo dice en vez de pedir que se intente otra vez', async () => {
    await atLastStep(async () => answer(nextCard('La tercera', '/la-tercera')))
    await act(async () => goNext().click())
    expect(toast()).toBe(s.nextNoSteps)
    expect(inWindow('.ov__title')!.textContent).toBe('Un hierro particular')
  })

  it('si se vuelve un paso atrás mientras llega la siguiente, la ventana se queda en ese paso', async () => {
    let arrive = (_: unknown) => {}
    await atLastStep(() => new Promise((resolve) => (arrive = resolve)))
    await act(async () => goNext().click())
    await act(async () => inWindow('.ov__prev')!.click())
    await act(async () => arrive(answer(nextPage())))
    expect(inWindow('.ov__title')!.textContent).toBe('Un hierro particular')
    expect(inWindow('.ov__where')!.textContent).toBe(s.step(1, 2))
    expect(inWindow('.toast[data-visible]')).toBeNull()
  })

  it('si la ventana se cerró mientras llegaba, al abrirla otra vez sale la guía de la página', async () => {
    let arrive = (_: unknown) => {}
    await atLastStep(() => new Promise((resolve) => (arrive = resolve)))
    await act(async () => goNext().click())
    expect(goNext().disabled).toBe(true)
    await act(async () => listeners.get('pagehide')!())
    await act(async () => button().click())
    await act(async () => arrive(answer(nextPage())))
    expect(inWindow('.ov__title')!.textContent).toBe('Un hierro particular')
  })

  it('una coordenada se copia como /travel con el portapapeles de la ventana', async () => {
    await openWithPip()
    await act(async () => inWindow('.ov__coords [data-copy]')!.click())
    expect(writeText).toHaveBeenCalledWith('/travel 2,-3')
    expect(inWindow('.toast[data-visible]')!.textContent).toBe(s.copied('/travel 2,-3'))
  })

  /** Abre la primera captura del paso, con la miniatura ya cargada (800×470). */
  async function openFirstShot() {
    await act(async () => inWindow('.ov__shots-btn')!.click())
    const thumb = pip.querySelector<HTMLImageElement>('.ov__shots img')!
    Object.defineProperty(thumb, 'naturalWidth', { value: 800 })
    Object.defineProperty(thumb, 'naturalHeight', { value: 470 })
    await act(async () => inWindow('.ov__shots button')!.click())
  }

  const inShot = (selector: string) => shotDoc.querySelector<HTMLElement>(selector)

  it('las capturas del paso, plegadas, y la grande en su propia ventana, al lado', async () => {
    await openWithPip()
    expect(inWindow('.ov__shots')).toBeNull()
    await openFirstShot()
    expect(pip.querySelectorAll('.ov__shots img')).toHaveLength(2)

    // A la proporción de la captura, a la izquierda de la pequeña (que está arriba a la
    // derecha) y arriba del todo: con su barra no cabe a ras de la pequeña.
    const inner = bigSize(800 / 470, { width: 1920, height: 1040 })
    expect(fakeWin.open).toHaveBeenCalledWith(
      '',
      SHOT_WINDOW,
      `popup,width=${inner.width},height=${inner.height},left=${1580 - SHOT_GAP - inner.width},top=0`,
    )
    expect(inShot('img')!.getAttribute('src')).toMatch(/\/img\/a\.webp$/)
    expect(shotDoc.title).toBe(s.shotTitle('Un hierro particular'))
    expect(inShot('p')!.textContent).toBe(s.shotHint)
    expect(shotWin.focus).toHaveBeenCalled()
    // La ventana pequeña no cambia de tamaño ni de sitio, y no pinta la captura dentro.
    expect(fakeWin.resizeTo).not.toHaveBeenCalled()
    expect(fakeWin.moveTo).not.toHaveBeenCalled()
    expect(inWindow('.ov__big')).toBeNull()
  })

  it('Escape o un clic en la ventana de la captura la cierran', async () => {
    await openWithPip()
    await openFirstShot()
    shotDoc.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
    expect(shotWin.close).toHaveBeenCalledTimes(1)

    await act(async () => inWindow('.ov__shots button')!.click())
    inShot('button')!.click()
    expect(shotWin.close).toHaveBeenCalledTimes(2)
  })

  it('otra captura en la ventana ya abierta la ajusta a su proporción y al lado de la pequeña', async () => {
    await openWithPip()
    await openFirstShot()
    // Recién abierta, el navegador ya la puso donde se pidió.
    expect(shotWin.resizeTo).not.toHaveBeenCalled()
    expect(shotWin.moveTo).not.toHaveBeenCalled()

    // La segunda es alta (470×800): el navegador ignora el tamaño y el sitio al reutilizarla.
    const second = pip.querySelectorAll<HTMLImageElement>('.ov__shots img')[1]!
    Object.defineProperty(second, 'naturalWidth', { value: 470 })
    Object.defineProperty(second, 'naturalHeight', { value: 800 })
    await act(async () => pip.querySelectorAll<HTMLElement>('.ov__shots button')[1]!.click())

    const area = { left: 0, top: 0, width: 1920, height: 1040 }
    const inner = bigSize(470 / 800, area)
    const place = shotPlacement(
      { left: 1580, top: 40, width: 320, height: 470 },
      { width: inner.width, height: inner.height + SHOT_FRAME },
      area,
    )
    // Su barra (67px) se mide en la ventana abierta.
    expect(shotWin.resizeTo).toHaveBeenCalledWith(inner.width, inner.height + 67)
    expect(shotWin.moveTo).toHaveBeenCalledWith(place.left, place.top)
    expect(inShot('img')!.getAttribute('src')).toMatch(/\/img\/b\.webp$/)
  })

  it('al salir de la página (otra dirección o cerrar la pestaña) se cierra la de la captura', async () => {
    await openWithPip()
    await openFirstShot()
    // Una navegación completa no desmonta React: solo llega pagehide.
    await act(async () => window.dispatchEvent(new Event('pagehide')))
    expect(shotWin.close).toHaveBeenCalledTimes(1)
  })

  it('otra captura se abre en la misma ventana', async () => {
    await openWithPip()
    await openFirstShot()
    await act(async () => pip.querySelectorAll<HTMLElement>('.ov__shots button')[1]!.click())
    expect(vi.mocked(fakeWin.open).mock.calls.map((call) => call[1])).toEqual([
      SHOT_WINDOW,
      SHOT_WINDOW,
    ])
    expect(shotDoc.querySelectorAll('img')).toHaveLength(1)
    expect(inShot('img')!.getAttribute('src')).toMatch(/\/img\/b\.webp$/)
  })

  it('Escape en la ventana pequeña cierra la de la captura, y cerrar la pequeña también', async () => {
    await openWithPip()
    await openFirstShot()
    await act(async () => {
      pip.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
    })
    expect(shotWin.close).toHaveBeenCalledTimes(1)

    await act(async () => inWindow('.ov__shots button')!.click())
    await act(async () => listeners.get('pagehide')!())
    expect(shotWin.close).toHaveBeenCalledTimes(2)
  })

  it('si el navegador no deja abrir la ventana de la captura, se ve dentro de la pequeña', async () => {
    vi.mocked(fakeWin.open).mockReturnValue(null)
    await openWithPip()
    await openFirstShot()
    expect(inWindow('.ov__big img')!.getAttribute('src')).toMatch(/\/img\/a\.webp$/)
    await act(async () => {
      pip.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
    })
    expect(inWindow('.ov__big')).toBeNull()
    await act(async () => inWindow('.ov__shots button')!.click())
    await act(async () => inWindow('.ov__big')!.click())
    expect(inWindow('.ov__big')).toBeNull()
    expect(fakeWin.resizeTo).not.toHaveBeenCalled()
  })

  it('si la ventana se cerró agrandada (v1.24.0), la siguiente se abre a su tamaño una vez', async () => {
    localStorage.setItem('ta-encima-agrandada', '1')
    const requestWindow = await openWithPip()
    expect(requestWindow).toHaveBeenLastCalledWith({
      width: 320,
      height: 440,
      preferInitialWindowPlacement: true,
    })
    expect(localStorage.getItem('ta-encima-agrandada')).toBeNull()

    await act(async () => listeners.get('pagehide')!())
    await act(async () => button().click())
    expect(requestWindow).toHaveBeenLastCalledWith({ width: 320, height: 440 })
  })

  it('al cerrarla se quita la marca, y al volver a abrirla sigue en su paso', async () => {
    await openWithPip()
    await act(async () => inWindow('.ov__next')!.click())
    await act(async () => listeners.get('pagehide')!())
    expect(marked()).toEqual(['', ''])
    expect(button().dataset.open).toBeUndefined()

    pip = document.implementation.createHTMLDocument('')
    ;(fakeWin as { document: Document }).document = pip
    await act(async () => button().click())
    expect(inWindow('.ov__where')!.textContent).toBe(s.step(2, 2))
  })

  it('sin Picture-in-Picture, una ventana aparte que avisa que no se queda encima', async () => {
    const open = vi.spyOn(window, 'open').mockReturnValue(fakeWin)
    await act(async () => root.render(<GuideOverlay slug={slug} title="Un hierro particular" />))
    await act(async () => button().click())
    expect(open).toHaveBeenCalledWith('', 'ta-encima', 'popup,width=320,height=440')
    expect(inWindow('.ov__warn')!.textContent).toBe(s.notOnTop)
    expect(inWindow('.ov__where')!.textContent).toBe(s.step(1, 2))
  })

  it('si el navegador bloquea la ventana, lo dice en la página', async () => {
    vi.spyOn(window, 'open').mockReturnValue(null)
    await act(async () => root.render(<GuideOverlay slug={slug} title="Un hierro particular" />))
    await act(async () => button().click())
    expect(host.querySelector('[role="status"]')!.textContent).toBe(opener.blocked)
    expect(marked()).toEqual(['', ''])
  })
})

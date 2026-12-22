// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { GuideSteps } from '@/components/game/GuideBody'
import { bigSize } from '@/components/game/overlay/big-window'
import { GuideOverlay } from '@/components/game/overlay/GuideOverlay'
import { OVERLAY_SIZE } from '@/components/game/overlay/open-window'
import {
  overlayStepKey,
  readGuide,
  savedStep,
  saveStep,
} from '@/components/game/overlay/read-guide'
import { overlayStrings as s } from '@/components/game/overlay/strings'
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
    expect(savedStep(store('1'), 'g', 3)).toBe(1)
    expect(savedStep(store('7'), 'g', 3)).toBe(2)
  })

  it('sin nada guardado, o con algo que no es un paso, empieza en el primero', () => {
    expect(savedStep(store(null), 'g', 3)).toBe(0)
    expect(savedStep(store('x'), 'g', 3)).toBe(0)
    expect(savedStep(store('-2'), 'g', 3)).toBe(0)
    // En modo privado estricto ya leer el almacenamiento lanza.
    const blocked = () => {
      throw new Error('bloqueado')
    }
    expect(savedStep(blocked, 'g', 3)).toBe(0)
    expect(() => saveStep(blocked, 'g', 1)).not.toThrow()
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

  beforeEach(() => {
    localStorage.clear()
    document.body.innerHTML = pageHtml()
    host = document.createElement('div')
    document.body.append(host)
    root = createRoot(host)
    pip = document.implementation.createHTMLDocument('')
    listeners = new Map()
    writeText = vi.fn(async () => {})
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
    } as unknown as Window
  })

  afterEach(() => {
    act(() => root.unmount())
    delete (window as { documentPictureInPicture?: unknown }).documentPictureInPicture
    vi.restoreAllMocks()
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
    expect(pip.title).toBe(s.windowTitle('Un hierro particular'))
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
    expect(localStorage.getItem(overlayStepKey(slug))).toBe('1')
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

  it('una coordenada se copia como /travel con el portapapeles de la ventana', async () => {
    await openWithPip()
    await act(async () => inWindow('.ov__coords [data-copy]')!.click())
    expect(writeText).toHaveBeenCalledWith('/travel 2,-3')
    expect(inWindow('.ov__toast')!.textContent).toBe(s.copied('/travel 2,-3'))
  })

  it('las capturas del paso, plegadas, y la grande dentro de la ventana', async () => {
    await openWithPip()
    expect(inWindow('.ov__shots')).toBeNull()
    await act(async () => inWindow('.ov__shots-btn')!.click())
    expect(pip.querySelectorAll('.ov__shots img')).toHaveLength(2)
    await act(async () => inWindow('.ov__shots button')!.click())
    expect(inWindow('.ov__big img')!.getAttribute('src')).toMatch(/\/img\/a\.webp$/)
  })

  /** Abre la primera captura del paso, con la miniatura ya cargada (800×470). */
  async function openFirstShot() {
    await act(async () => inWindow('.ov__shots-btn')!.click())
    const thumb = pip.querySelector<HTMLImageElement>('.ov__shots img')!
    Object.defineProperty(thumb, 'naturalWidth', { value: 800 })
    Object.defineProperty(thumb, 'naturalHeight', { value: 470 })
    await act(async () => inWindow('.ov__shots button')!.click())
  }

  it('la captura grande agranda la ventana y al cerrarla vuelve a su tamaño', async () => {
    await openWithPip()
    await openFirstShot()
    const resizeTo = vi.mocked(fakeWin.resizeTo)
    expect(resizeTo).toHaveBeenCalledTimes(1)
    const [width, height] = resizeTo.mock.calls[0]!
    // El contenido, a la proporción de la captura; el marco de la ventana (30px) aparte.
    const inner = bigSize(800 / 470, { width: 1920, height: 1040 })
    expect([width, height]).toEqual([inner.width, inner.height + 30])
    expect(width).toBeGreaterThan(320)
    // Picture-in-Picture no deja moverla: la coloca el navegador.
    expect(fakeWin.moveTo).not.toHaveBeenCalled()

    await act(async () => inWindow('.ov__big')!.click())
    expect(inWindow('.ov__big')).toBeNull()
    expect(resizeTo).toHaveBeenLastCalledWith(320, 470)
  })

  it('en una ventana aparte la mueve para que quepa y Escape la devuelve a su sitio', async () => {
    vi.spyOn(window, 'open').mockReturnValue(fakeWin)
    await act(async () => root.render(<GuideOverlay slug={slug} title="Un hierro particular" />))
    await act(async () => button().click())
    await openFirstShot()
    const [width] = vi.mocked(fakeWin.resizeTo).mock.calls[0]!
    expect(fakeWin.moveTo).toHaveBeenCalledWith(1920 - width, 40)

    await act(async () => {
      pip.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
    })
    expect(inWindow('.ov__big')).toBeNull()
    expect(fakeWin.resizeTo).toHaveBeenLastCalledWith(320, 470)
    expect(fakeWin.moveTo).toHaveBeenLastCalledWith(1580, 40)
  })

  it('en Picture-in-Picture, si Escape no puede devolverla, lo hace el siguiente clic', async () => {
    await openWithPip()
    await openFirstShot()
    const resizeTo = vi.mocked(fakeWin.resizeTo)
    // Escape no cuenta como gesto: Picture-in-Picture no deja cambiar el tamaño.
    resizeTo.mockImplementationOnce(() => {
      throw new DOMException('Sin gesto', 'NotAllowedError')
    })
    await act(async () => {
      pip.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
    })
    expect(inWindow('.ov__big')).toBeNull()
    expect(resizeTo).toHaveBeenCalledTimes(2)

    // Otra captura con la ventana aún grande: no la agranda otra vez, y al cerrarla vuelve.
    await act(async () => inWindow('.ov__shots button')!.click())
    expect(inWindow('.ov__big img')).not.toBeNull()
    expect(resizeTo).toHaveBeenCalledTimes(2)
    await act(async () => inWindow('.ov__big')!.click())
    expect(resizeTo).toHaveBeenCalledTimes(3)
    expect(resizeTo).toHaveBeenLastCalledWith(320, 470)

    // Escape otra vez sin gesto, y un clic en cualquier sitio de la ventana la devuelve.
    await act(async () => inWindow('.ov__shots button')!.click())
    expect(resizeTo).toHaveBeenCalledTimes(4)
    resizeTo.mockImplementationOnce(() => {
      throw new DOMException('Sin gesto', 'NotAllowedError')
    })
    await act(async () => {
      pip.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
    })
    const calls = resizeTo.mock.calls.length
    await act(async () => inWindow('.ov__where')!.click())
    expect(resizeTo).toHaveBeenCalledTimes(calls + 1)
    expect(resizeTo).toHaveBeenLastCalledWith(320, 470)
    // Ya devuelta: otro clic no la toca.
    await act(async () => inWindow('.ov__where')!.click())
    expect(resizeTo).toHaveBeenCalledTimes(calls + 1)
  })

  it('si la ventana se cierra agrandada, la siguiente se abre a su tamaño, no al recordado', async () => {
    const requestWindow = await openWithPip()
    await openFirstShot()
    await act(async () => listeners.get('pagehide')!())
    await act(async () => button().click())
    expect(requestWindow).toHaveBeenLastCalledWith({
      width: 320,
      height: 440,
      preferInitialWindowPlacement: true,
    })

    // Devuelta a su tamaño antes de cerrarla: la siguiente se abre donde la dejó el jugador.
    await openFirstShot()
    await act(async () => inWindow('.ov__big')!.click())
    await act(async () => listeners.get('pagehide')!())
    await act(async () => button().click())
    expect(requestWindow).toHaveBeenLastCalledWith({ width: 320, height: 440 })
  })

  it('si el navegador no deja agrandarla, la captura se ve dentro de la ventana como está', async () => {
    vi.mocked(fakeWin.resizeTo).mockImplementation(() => {
      throw new DOMException('Sin gesto', 'NotAllowedError')
    })
    await openWithPip()
    await openFirstShot()
    expect(inWindow('.ov__big img')).not.toBeNull()
    await act(async () => inWindow('.ov__big')!.click())
    expect(fakeWin.resizeTo).toHaveBeenCalledTimes(1)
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
    expect(host.querySelector('[role="status"]')!.textContent).toBe(s.blocked)
    expect(marked()).toEqual(['', ''])
  })
})

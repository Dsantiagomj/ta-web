// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'

import { GuideSteps } from '@/components/game/GuideBody'
import { GuideOverlay } from '@/components/game/overlay/GuideOverlay'
import { savedStep } from '@/components/game/overlay/read-guide'
import { overlaySearchStrings as f } from '@/components/game/overlay/search-strings'
import { overlayButtonStrings as opener } from '@/components/game/overlay/button-strings'
import { overlayStrings as s } from '@/components/game/overlay/strings'
import { resetEntries } from '@/components/site/search'
import type { GuideStep, RichTextState } from '@/lib/guides/page'
import type { GuideIndexRow, SearchIndex } from '@/lib/search/guide-index'

// El buscador de «Encima del juego» (encima-buscar, 2026-12-28): busca en las guías de la web y
// abre la elegida en la misma ventana; al volver, cada guía sigue en el paso en que se dejó.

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

const stepsOf = (...texts: string[]): GuideStep[] =>
  texts.map((text, index) => ({
    key: `p${index}`,
    blocks: [{ kind: 'richText', key: `t${index}`, content: paragraph(text) }],
  }))

const page = (...texts: string[]) => renderToStaticMarkup(<GuideSteps steps={stepsOf(...texts)} />)

const RATS = 'Verdaderas ratas de biblioteca'
const GUIDES: readonly GuideIndexRow[] = [
  ['Un hierro particular', 'un-hierro-particular', 'Forja', 20],
  [RATS, 'verdaderas-ratas', 'Bibliotecas', 35],
  ['Las ratas de Bonta', 'ratas-de-bonta', null, 60],
  ['Otra cosa', 'otra-cosa', null, null],
  ['Solo en prosa', 'solo-en-prosa', null, 10],
]

const answer = (body: string, ok = true) => ({
  ok,
  status: ok ? 200 : 500,
  text: async () => body,
  json: async () => JSON.parse(body) as unknown,
})

beforeAll(async () => void (await import('@/components/game/overlay/guide-window')))

describe('el buscador de la ventana de una guía', () => {
  const slug = 'un-hierro-particular'
  let host: HTMLDivElement
  let root: Root
  let pip: Document
  let fakeWin: Window
  let guideOk: boolean
  let indexOk: boolean
  /** Lo que contesta /api/search/guides; cada prueba empieza con el suyo. */
  let index: SearchIndex

  beforeEach(() => {
    localStorage.clear()
    resetEntries()
    guideOk = true
    indexOk = true
    index = { guides: [...GUIDES] }
    document.body.innerHTML = page('Habla con Oto Mustam.', 'Ve a la forja.', 'Vuelve con él.')
    host = document.createElement('div')
    document.body.append(host)
    root = createRoot(host)
    pip = document.implementation.createHTMLDocument('')
    fakeWin = {
      document: pip,
      closed: false,
      focus: vi.fn(),
      close: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      navigator: { clipboard: { writeText: vi.fn() } },
      localStorage,
      innerWidth: 320,
      innerHeight: 440,
      outerWidth: 320,
      outerHeight: 470,
      resizeTo: vi.fn(),
      moveTo: vi.fn(),
      open: vi.fn(() => null),
    } as unknown as Window
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string) => {
        if (url === '/api/search/guides') return answer(JSON.stringify(index), indexOk)
        if (url.endsWith('/solo-en-prosa')) return answer('<p>Solo texto.</p>')
        if (url.endsWith('/verdaderas-ratas')) {
          return answer(page('Baja a la alcantarilla.', 'Lee el libro.'), guideOk)
        }
        return answer('', false)
      }),
    )
  })

  afterEach(() => {
    act(() => root.unmount())
    delete (window as { documentPictureInPicture?: unknown }).documentPictureInPicture
    vi.restoreAllMocks()
    vi.unstubAllGlobals()
  })

  const inWindow = (selector: string) => pip.querySelector<HTMLElement>(selector)
  const lupa = () => pip.querySelector<HTMLButtonElement>(`button[aria-label="${f.open}"]`)!
  const field = () => inWindow('.ovs input') as HTMLInputElement
  const options = () => [...pip.querySelectorAll<HTMLElement>('.ovs [role="option"]')]
  const where = () => inWindow('.ov__where')!.textContent
  const title = () => inWindow('.ov__title')!.textContent
  const key = (target: Element, name: string) =>
    act(async () => {
      target.dispatchEvent(new KeyboardEvent('keydown', { key: name, bubbles: true }))
    })

  /** Escribe en el campo como lo haría el teclado: React escucha `input`. */
  async function type(text: string) {
    const input = field()
    const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!
    await act(async () => {
      set.call(input, text)
      input.dispatchEvent(new Event('input', { bubbles: true }))
    })
    await vi.waitFor(() =>
      expect(inWindow('.ovs [role="status"]')?.textContent).not.toBe(f.loading),
    )
  }

  async function open() {
    const requestWindow = vi.fn(async () => fakeWin)
    ;(window as { documentPictureInPicture?: unknown }).documentPictureInPicture = { requestWindow }
    await act(async () => root.render(<GuideOverlay slug={slug} title="Un hierro particular" />))
    await act(async () => host.querySelector<HTMLButtonElement>('.enc-open')!.click())
  }

  async function search(text: string) {
    await act(async () => lupa().click())
    await type(text)
  }

  it('la lupa abre el buscador encima de la ventana, con el foco en el campo', async () => {
    await open()
    expect(lupa().getAttribute('aria-expanded')).toBe('false')
    await act(async () => lupa().click())
    expect(inWindow('.ovs')!.getAttribute('role')).toBe('dialog')
    expect(lupa().getAttribute('aria-expanded')).toBe('true')
    expect(pip.activeElement).toBe(field())
    expect(inWindow('.ovs__hint')!.textContent).toBe(f.hint)
    // Lo de debajo no se alcanza con el teclado.
    expect(inWindow('.ov__steps')!.hasAttribute('inert')).toBe(true)
  })

  it('con una letra pide otra; con más, las guías que encajan, con su nivel y su logro', async () => {
    await open()
    await search('r')
    expect(inWindow('.ovs [role="status"]')!.textContent).toBe(f.short)
    await type('ratas')
    expect(options().map((o) => o.querySelector('.ovs__name')!.textContent)).toEqual([
      'Las ratas de Bonta',
      RATS,
    ])
    expect(options()[1]!.querySelector('mark')!.textContent).toBe('ratas')
    expect(options()[1]!.querySelector('.ovs__meta')!.textContent).toBe('Nivel 35 · Bibliotecas')
    expect(options()[0]!.getAttribute('aria-selected')).toBe('true')
  })

  it('con más de cincuenta, las veinte mejores y que siga escribiendo; con veinte justas, todas', async () => {
    const many = (n: number) =>
      Array.from({ length: n }, (_, i): GuideIndexRow => [
        `Ratas ${i + 1}`,
        `ratas-${i + 1}`,
        null,
        1,
      ])
    index = { guides: [...GUIDES, ...many(51)] }
    await open()
    await search('ratas')
    expect(options()).toHaveLength(20)
    expect(inWindow('.ovs [role="status"]')!.textContent).toBe(f.many)

    index = { guides: [...GUIDES, ...many(18)] }
    resetEntries()
    await act(async () => inWindow(`button[aria-label="${f.close}"]`)!.click())
    await vi.waitFor(() => expect(inWindow('.ovs')).toBeNull())
    await search('ratas')
    expect(options()).toHaveLength(20)
    expect(inWindow('.ovs [role="status"]')).toBeNull()
  })

  it('sin ninguna, lo dice', async () => {
    await open()
    await search('zzqq')
    expect(options()).toHaveLength(0)
    expect(inWindow('.ovs [role="status"]')!.textContent).toBe(f.none('zzqq'))
  })

  it('las flechas recorren la lista y Enter abre la guía en la misma ventana', async () => {
    await open()
    await search('ratas')
    await key(field(), 'ArrowDown')
    expect(options()[1]!.getAttribute('aria-selected')).toBe('true')
    expect(field().getAttribute('aria-activedescendant')).toBe(options()[1]!.id)
    // Mientras se busca, la flecha a la derecha no cambia de paso.
    await key(pip.body, 'ArrowRight')
    expect(where()).toBe(s.step(1, 3))
    await key(field(), 'Enter')
    await vi.waitFor(() => expect(title()).toBe(RATS))
    expect(vi.mocked(fetch).mock.calls.at(-1)![0]).toMatch(/\/verdaderas-ratas$/)
    expect(inWindow('.ov__text')!.textContent).toContain('Baja a la alcantarilla.')
    expect(where()).toBe(s.step(1, 2))
    expect(pip.title).toBe(opener.windowTitle(RATS))
    expect(fakeWin.close).not.toHaveBeenCalled()
    await vi.waitFor(() => expect(inWindow('.ovs')).toBeNull())
  })

  it('«Anterior» en el paso 1 vuelve a la guía de antes, al paso en que se dejó', async () => {
    await open()
    await act(async () => inWindow('.ov__next')!.click())
    expect(where()).toBe(s.step(2, 3))
    await search('verdaderas')
    await act(async () => options()[0]!.click())
    await vi.waitFor(() => expect(title()).toBe(RATS))
    await act(async () => inWindow('.ov__prev')!.click())
    expect(title()).toBe('Un hierro particular')
    expect(where()).toBe(s.step(2, 3))
    // Otra vez la de la página: su paso se marca en ella.
    expect(document.querySelectorAll('.qstep')[1]!.getAttribute('aria-current')).toBe('step')
  })

  it('sin nada escrito, «En esta ventana» vuelve a una guía al paso en que se dejó', async () => {
    await open()
    await act(async () => inWindow('.ov__next')!.click())
    await search('verdaderas')
    await act(async () => options()[0]!.click())
    await vi.waitFor(() => expect(title()).toBe(RATS))
    await act(async () => inWindow('.ov__next')!.click())
    expect(savedStep(() => localStorage, 'verdaderas-ratas', '', 2)).toBe(1)

    await act(async () => lupa().click())
    expect(inWindow('.ovs__k')!.textContent).toBe(f.here)
    expect(options().map((o) => o.textContent)).toEqual([
      `${RATS}${f.current}`,
      `Un hierro particular${f.page}`,
    ])
    await act(async () => options()[1]!.click())
    expect(title()).toBe('Un hierro particular')
    expect(where()).toBe(s.step(2, 3))
  })

  it('si la guía no llega, lo dice y el buscador sigue abierto para probar otra vez', async () => {
    guideOk = false
    await open()
    await search('verdaderas')
    await act(async () => options()[0]!.click())
    await vi.waitFor(() => expect(inWindow('.ovs [role="status"]')!.textContent).toBe(s.openFailed))
    expect(title()).toBe('Un hierro particular')
    guideOk = true
    await act(async () => options()[0]!.click())
    await vi.waitFor(() => expect(title()).toBe(RATS))
  })

  it('una guía sin pasos no se abre: lo dice y la ventana se queda donde estaba', async () => {
    await open()
    await search('prosa')
    await act(async () => options()[0]!.click())
    await vi.waitFor(() => expect(inWindow('.ovs [role="status"]')!.textContent).toBe(s.noSteps))
    expect(title()).toBe('Un hierro particular')
  })

  it('si el índice no llega, lo dice con «Reintentar»', async () => {
    indexOk = false
    await open()
    await search('ratas')
    expect(inWindow('.ovs [role="status"]')!.textContent).toContain(f.failed)
    indexOk = true
    await act(async () => inWindow('.ovs__retry')!.click())
    await vi.waitFor(() => expect(options()).toHaveLength(2))
  })

  it('Escape lo cierra y el foco vuelve a la lupa', async () => {
    await open()
    await act(async () => lupa().click())
    await key(field(), 'Escape')
    await vi.waitFor(() => expect(inWindow('.ovs')).toBeNull())
    expect(pip.activeElement).toBe(lupa())
    expect(inWindow('.ov__steps')!.hasAttribute('inert')).toBe(false)
  })
})

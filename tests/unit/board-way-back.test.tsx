// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'

import { takeWay } from '@/components/board/come-back'
import { boardWay, keepView, useWay } from '@/components/board/way-back'

import {
  answers,
  asked,
  button,
  checklist,
  inPanel,
  json,
  mount,
  openPanel,
  panel,
  PLACE,
  press,
  says,
  serve,
  type,
  unmount,
} from './board-harness'
import { boardConversation, boardPost } from './board-fixtures'

// «Ver en grande» y la vuelta al paso (C1; DESIGN.md, Notice board). La altura de verdad, con la red
// lenta y el salto del navegador, la prueba tests/e2e/cuentas-vuelta.spec.ts.

const KEY = 'ta-web:tablero-vuelta'
const PAGE = '/checklist-nebuloso'
const saved = () => JSON.parse(sessionStorage.getItem(KEY)!) as Record<string, unknown>
const link = (name: string) =>
  [...panel()!.querySelectorAll('a')].find((one) => one.textContent === name)!
/** Sale por un enlace, sin que happy-dom navegue. */
const leave = (name: string) => {
  link(name).addEventListener('click', (event) => event.preventDefault())
  return press(link(name))
}
const heading = () => panel()!.querySelector('h2')!.textContent
const scrollTo = vi.fn()

function arrive({ from = '', wide = true }: { from?: string; wide?: boolean } = {}) {
  window.location.href = `http://localhost${PAGE}#paso-9`
  Object.defineProperty(document, 'referrer', {
    configurable: true,
    value: from && `http://localhost${from}`,
  })
  Object.defineProperty(document, 'readyState', { configurable: true, value: 'complete' })
  vi.stubGlobal('scrollTo', scrollTo)
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: query.includes('min-width: 64rem') && wide,
    addEventListener: () => {},
    removeEventListener: () => {},
  }))
}
const way = (patch: object = {}) =>
  sessionStorage.setItem(
    KEY,
    JSON.stringify({
      href: `${PAGE}#paso-9`,
      label: 'Volver al paso 9 de Nebuloso',
      place: 'step:paso-a',
      y: 640,
      inner: 0,
      mine: false,
      post: '',
      form: false,
      ...patch,
    }),
  )
/** Deja pasar cuadros y peticiones, y comprueba fuera de `act`. */
const until = (check: () => void) =>
  vi.waitFor(async () => {
    await act(() => new Promise((done) => setTimeout(done, 10)))
    check()
  })
const settle = () => act(() => new Promise((done) => setTimeout(done, 120)))

// Los trozos que bajan aparte, ya en memoria: la primera vez tardan.
beforeAll(() =>
  Promise.all([
    import('@/components/board/BoardPanel'),
    import('@/components/board/Thread'),
    import('@/components/board/PostForm'),
    import('@/components/board/back-to-step'),
  ]),
)
beforeEach(() => {
  sessionStorage.clear()
  scrollTo.mockClear()
  serve()
  answers.set(
    'GET /api/tablero/a1',
    json({ id: 'a1', post: boardPost({ inside: true }), conversation: boardConversation({}) }),
  )
  arrive()
})
afterEach(unmount)

describe('«Ver en grande»', () => {
  it('lleva a lo mismo que se ve y apunta la vuelta', async () => {
    await mount(checklist, { premium: true })
    await openPanel()
    await says('Kiwi')
    expect(link('Ver en grande').getAttribute('href')).toBe('/tablero?para=step%3Apaso-a')
    expect(link('Ver todos los anuncios').getAttribute('href')).toBe('/tablero')
    await press(inPanel('Los míos'))
    expect(link('Ver en grande').getAttribute('href')).toBe('/tablero?ver=mios')
    await press(inPanel('Este paso'))
    await says('Kiwi')
    await press(inPanel('Kiwi'))
    expect(link('Ver en grande').getAttribute('href')).toBe(
      '/tablero?para=step%3Apaso-a&anuncio=a1',
    )
    await leave('Ver en grande')
    expect(saved()).toMatchObject({
      href: PLACE.href,
      label: 'Volver al paso 9 de Nebuloso',
      place: 'step:paso-a',
      mine: false,
      post: 'a1',
      form: false,
    })
  })

  it('sin nadie y con Premium abre el formulario; lo escrito a medias va también', async () => {
    answers.set('GET /api/tablero?', json({ posts: [], next: null, place: PLACE }))
    await mount(checklist, { premium: true })
    await openPanel()
    await until(() => expect(panel()!.querySelector('textarea')).not.toBeNull())
    await type(panel()!.querySelector('textarea')!, 'Esta noche')
    expect(link('Ver en grande').getAttribute('href')).toBe(
      '/tablero?para=step%3Apaso-a&publicar=1',
    )
    expect(sessionStorage.getItem('ta-web:tablero-borradores')).toContain('Esta noche')
  })
})

describe('la vuelta', () => {
  it('en pantalla ancha, el panel con lo último que se vio y la página a su altura', async () => {
    arrive({ from: '/tablero' })
    way({ post: 'a1' })
    await mount(checklist)
    await until(() => expect(panel()?.open).toBe(true))
    await until(() => expect(scrollTo).toHaveBeenCalledWith({ top: 640, behavior: 'instant' }))
    await until(() => expect(asked).toContain('/api/tablero/a1'))
    expect(heading()).toBe('Conversación')
    expect(sessionStorage.getItem(KEY)).toBeNull()
  })

  it('abre «Los míos» o el formulario si eso se veía', async () => {
    arrive({ from: '/tablero' })
    way({ form: true })
    await mount(checklist, { premium: true })
    await until(() => expect(heading()).toBe('Nuevo anuncio'))
  })

  it('en el móvil el panel taparía el paso: solo el foco, en el botón', async () => {
    arrive({ from: '/tablero', wide: false })
    way({ post: 'a1' })
    await mount(checklist)
    await until(() => expect(document.activeElement).toBe(button()))
    await until(() => expect(scrollTo).toHaveBeenCalled())
    expect(panel()).toBeNull()
  })

  it('si quien lee ya se movió, no toca nada', async () => {
    arrive({ from: '/tablero' })
    way({ post: 'a1' })
    // El paso llega tarde, como con la red lenta.
    await mount(checklist.replace(' data-open', ''))
    await settle()
    window.dispatchEvent(new Event('wheel'))
    document.querySelector('.ck-step')!.setAttribute('data-open', '')
    await settle()
    expect(panel()).toBeNull()
    expect(scrollTo).not.toHaveBeenCalled()
  })

  it.each([
    ['se llegó desde otra página', '/dofus', PAGE],
    ['el camino es de otra página', '/tablero', '/checklist-hielos'],
  ])('no vuelve si %s', async (_, from, page) => {
    arrive({ from })
    way({ href: `${page}#paso-9` })
    await mount(checklist)
    await settle()
    expect(panel()).toBeNull()
    expect(scrollTo).not.toHaveBeenCalled()
  })

  it('con la página guardada entera por el navegador, el panel abierto se pone al día', async () => {
    await mount(checklist)
    await openPanel()
    await says('Kiwi')
    way({ post: 'a1' })
    const event = Object.assign(new Event('pageshow'), { persisted: true })
    await act(async () => window.dispatchEvent(event))
    await until(() => expect(heading()).toBe('Conversación'))
    expect(asked.filter((url) => url.includes('/resumen'))).toHaveLength(2)
    // La altura ya la guardó el navegador.
    expect(scrollTo).not.toHaveBeenCalledWith({ top: 640, behavior: 'instant' })
  })

  it.each([
    'null',
    '{',
    '7',
    '{}',
    '{"href":7,"label":"x","place":"y"}',
    // De otro formato, sin el sitio: `takeWay` busca con él el botón del paso.
    '{"href":"/checklist-nebuloso#paso-9","label":"x"}',
  ])('con «%s» guardado no hay vuelta, y todo lo demás sigue', async (value) => {
    arrive({ from: '/tablero' })
    sessionStorage.setItem(KEY, value)
    expect(() => keepView({ mine: true, post: '', form: false, para: '' })).not.toThrow()
    expect(sessionStorage.getItem(KEY)).toBe(value)
    let way: unknown = 'sin leer'
    const Read = () => {
      way = useWay()
      return null
    }
    const root = createRoot(document.createElement('div'))
    await act(async () => root.render(<Read />))
    expect(way).toBeNull()
    await act(async () => root.unmount())
    expect(takeWay(boardWay)).toBeNull()
    expect(sessionStorage.getItem(KEY)).toBeNull()
    await mount(checklist)
  })

  const draft = (value: unknown) => JSON.stringify({ [`form:${PLACE.href}`]: value })
  it.each(['null', draft(5), draft({}), draft({ body: 7, needed: 'x', level: 200 })])(
    'con los borradores estropeados (%s), el formulario se puede usar',
    async (value) => {
      sessionStorage.setItem('ta-web:tablero-borradores', value)
      answers.set('GET /api/tablero?', json({ posts: [], next: null, place: PLACE }))
      await mount(checklist, { premium: true })
      await openPanel()
      await until(() => expect(panel()!.querySelector('textarea')).not.toBeNull())
      expect(panel()!.querySelector('textarea')!.value).toBe('')
      expect(panel()!.querySelector('output')!.textContent).toBe('3')
      await type(panel()!.querySelector('textarea')!, 'Esta noche')
      expect(sessionStorage.getItem('ta-web:tablero-borradores')).toContain('Esta noche')
    },
  )

  it('un borrador bueno sale entero', async () => {
    const good = { body: 'Esta noche', needed: 2, level: '150' }
    sessionStorage.setItem('ta-web:tablero-borradores', draft(good))
    answers.set('GET /api/tablero?', json({ posts: [], next: null, place: PLACE }))
    await mount(checklist, { premium: true })
    await openPanel()
    await until(() => expect(panel()!.querySelector('textarea')?.value).toBe('Esta noche'))
    expect(panel()!.querySelector('output')!.textContent).toBe('2')
    expect(panel()!.querySelector<HTMLInputElement>('.tb-input--n')!.value).toBe('150')
  })
})

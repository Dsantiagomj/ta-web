// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

// Las piezas del panel de las páginas (odd/tasks/panel-escritura.md, T5): la vista previa de
// Google, la de «Dónde va» y el estado de un texto de los índices.

const form = vi.hoisted(() => ({
  values: {} as Record<string, unknown>,
  setValue: vi.fn(),
}))

vi.mock('@payloadcms/ui', () => ({
  useField: ({ path }: { path: string }) => ({
    value: form.values[path],
    setValue: (value: unknown) => {
      form.values[path] = value
      form.setValue(path, value)
    },
  }),
  useFormFields: (selector: (state: [Record<string, { value: unknown }>]) => unknown) =>
    selector([
      Object.fromEntries(Object.entries(form.values).map(([key, value]) => [key, { value }])),
    ]),
  useConfig: () => ({ config: { serverURL: '', routes: { api: '/api' } } }),
  useLocale: () => ({ code: 'es' }),
}))

const { SearchPreview } = await import('@/components/page-admin/SearchPreview')
const { WherePreview } = await import('@/components/page-admin/WherePreview')
const { CopyDefaultDescription } = await import('@/components/page-admin/CopyDefaultDescription')

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

let host: HTMLDivElement
let root: Root

beforeEach(() => {
  form.values = {}
  form.setValue.mockClear()
  host = document.createElement('div')
  document.body.append(host)
  root = createRoot(host)
})

afterEach(() => {
  act(() => root.unmount())
  host.remove()
  vi.unstubAllGlobals()
})

const render = (node: React.ReactNode) => act(() => root.render(node))

describe('SearchPreview', () => {
  it('pinta dirección, título y descripción como Google, con lo escrito', () => {
    form.values = {
      slug: 'como-llegar',
      title: 'Cómo llegar',
      'seo.metaTitle': 'Cómo llegar a Frigost',
      'seo.metaDescription': 'Nivel 50.',
    }
    render(<SearchPreview />)
    expect(host.querySelector('.ta-serp__url')?.textContent).toBe(
      'torrentearcano.com › como-llegar',
    )
    expect(host.querySelector('.ta-serp__title')?.textContent).toBe('Cómo llegar a Frigost')
    expect(host.querySelector('.ta-serp__description')?.textContent).toBe('Nivel 50.')
  })

  it('vacío: el título de la página y el aviso de que se rellena con el texto', () => {
    form.values = { slug: 'x', title: 'Frigost' }
    render(<SearchPreview />)
    expect(host.querySelector('.ta-serp__title')?.textContent).toBe('Frigost')
    expect(host.querySelector('.ta-serp__description')?.textContent).toMatch(/principio del texto/)
  })
})

describe('WherePreview', () => {
  const flush = () => act(async () => {})

  it('sin página superior: migas con Inicio y el título, y la dirección', () => {
    form.values = { slug: 'emote', title: 'Emote' }
    render(<WherePreview parentCollection="pages" />)
    expect(host.querySelector('.ta-where__crumbs')?.textContent).toBe('Inicio › Emote')
    expect(host.querySelector('.ta-where__address')?.textContent).toBe('torrentearcano.com/emote')
  })

  it('con página superior publicada, la pone en las migas; la dirección sigue siendo /slug', async () => {
    form.values = { slug: 'como-llegar', title: 'Cómo llegar', parent: 5 }
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ title: 'Frigost', state: 'published' }),
    })
    vi.stubGlobal('fetch', fetchMock)
    render(<WherePreview parentCollection="pages" />)
    await flush()
    expect(fetchMock.mock.calls[0]![0]).toContain('/api/pages/5')
    expect(host.querySelector('.ta-where__crumbs')?.textContent).toBe(
      'Inicio › Frigost › Cómo llegar',
    )
    expect(host.querySelector('.ta-where__address')?.textContent).toBe(
      'torrentearcano.com/como-llegar',
    )
  })

  it('una superior sin publicar avisa de que no sale', async () => {
    form.values = { slug: 'a', title: 'A', parent: 5 }
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({ title: 'Frigost', state: 'preparing' }),
      }),
    )
    render(<WherePreview parentCollection="pages" />)
    await flush()
    expect(host.querySelector('.ta-where__crumbs')?.textContent).toBe('Inicio › A')
    expect(host.textContent).toMatch(/aún no está Publicada/)
  })

  it('en el menú: sale con su nombre o con el título; o avisa de que no sale', () => {
    form.values = { slug: 'feca-1', title: 'Feca', inMenu: true, menuName: '' }
    render(<WherePreview showMenu />)
    expect(host.querySelector('.ta-where__menu')?.textContent).toMatch(/«Feca»/)
    form.values = { ...form.values, inMenu: false }
    render(<WherePreview showMenu />)
    expect(host.querySelector('.ta-where__menu')?.textContent).toMatch(/No sale/)
  })
})

describe('CopyDefaultDescription', () => {
  const props = { path: 'home.title', help: 'El título grande.', defaultText: 'Explora' }
  const button = () => host.querySelector('button')

  it('vacío: dice cuál es el texto por defecto y no ofrece volver', () => {
    form.values = { 'home.title': '' }
    render(<CopyDefaultDescription {...props} />)
    expect(host.textContent).toContain('El título grande.')
    expect(host.textContent).toContain('Por defecto: «Explora»')
    expect(button()).toBeNull()
  })

  it('igual al de siempre: lo dice, sin botón', () => {
    form.values = { 'home.title': 'Explora' }
    render(<CopyDefaultDescription {...props} />)
    expect(host.textContent).toMatch(/texto por defecto/)
    expect(button()).toBeNull()
  })

  it('cambiado: avisa y el botón vacía el campo', () => {
    form.values = { 'home.title': 'Otro' }
    render(<CopyDefaultDescription {...props} />)
    expect(host.textContent).toContain('Cambiado.')
    expect(button()?.textContent).toBe('Volver al texto por defecto')
    act(() => button()!.click())
    expect(form.setValue).toHaveBeenCalledWith('home.title', '')
  })
})

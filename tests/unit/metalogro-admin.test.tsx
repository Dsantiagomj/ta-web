// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

// El formulario del metalogro (odd/tasks/panel-escritura.md, T4, S6): la vista de su ficha del
// índice, que lee el formulario en vivo y pide la imagen del personaje una vez por elegido.

const form = vi.hoisted(() => ({ values: {} as Record<string, unknown> }))

vi.mock('@payloadcms/ui', () => ({
  useFormFields: (selector: (state: [Record<string, { value: unknown }>]) => unknown) =>
    selector([
      Object.fromEntries(Object.entries(form.values).map(([key, value]) => [key, { value }])),
    ]),
  useConfig: () => ({ config: { serverURL: '', routes: { api: '/api' } } }),
}))

const { TilePreview } = await import('@/components/metalogro-admin/TilePreview')
const { representativeArt, representativeRef } =
  await import('@/components/metalogro-admin/preview-model')

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

describe('representativeRef', () => {
  it('lee la relación polimórfica del formulario', () => {
    expect(representativeRef({ relationTo: 'npcs', value: 7 })).toEqual({ to: 'npcs', id: 7 })
    expect(representativeRef({ relationTo: 'monsters', value: { id: 9 } })).toEqual({
      to: 'monsters',
      id: 9,
    })
  })
  it('sin personaje o con una relación rara no hay referencia', () => {
    expect(representativeRef(null)).toBeNull()
    expect(representativeRef({ relationTo: 'pages', value: 1 })).toBeNull()
    expect(representativeRef({ relationTo: 'npcs', value: null })).toBeNull()
  })
})

describe('representativeArt', () => {
  it('un PNJ enseña su render derecho; un monstruo, su imagen', () => {
    expect(representativeArt('npcs', { renderRight: { url: '/r.png' } })).toBe('/r.png')
    expect(representativeArt('monsters', { image: { url: '/m.png' } })).toBe('/m.png')
  })
  it('la corrección de Torre gana, y si lo ocultó no hay imagen', () => {
    expect(
      representativeArt('monsters', {
        image: { url: '/m.png' },
        correction: { image: { url: '/c.png' } },
      }),
    ).toBe('/c.png')
    expect(
      representativeArt('npcs', { renderRight: { url: '/r.png' }, correction: { hidden: true } }),
    ).toBeNull()
  })
  it('sin archivo con dirección no hay imagen', () => {
    expect(representativeArt('npcs', { renderRight: 4 })).toBeNull()
    expect(representativeArt('npcs', {})).toBeNull()
  })
})

describe('TilePreview', () => {
  let host: HTMLDivElement
  let root: Root
  const fetchMock = vi.fn()

  beforeEach(() => {
    form.values = { name: 'Frigost', section: 'zones' }
    fetchMock.mockReset()
    fetchMock.mockResolvedValue({
      ok: true,
      json: async () => ({ name: 'Conde', image: { url: '/conde.png' } }),
    })
    vi.stubGlobal('fetch', fetchMock)
    host = document.createElement('div')
    document.body.append(host)
    root = createRoot(host)
  })
  afterEach(() => {
    act(() => root.unmount())
    host.remove()
    vi.unstubAllGlobals()
  })

  const render = async () => {
    await act(async () => root.render(<TilePreview />))
  }

  it('enseña el nombre y la sección, con una silueta sin personaje', async () => {
    await render()
    expect(host.textContent).toContain('Así se verá en /metalogros')
    expect(host.textContent).toContain('Frigost')
    expect(host.textContent).toContain('Zonas')
    expect(host.querySelector('img')).toBeNull()
    expect(host.querySelector('[data-silhouette]')).not.toBeNull()
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('sin sección se ve en Zonas, como en el índice', async () => {
    form.values = { name: 'Frigost' }
    await render()
    expect(host.textContent).toContain('Zonas')
  })

  it('con un monstruo elegido pide su imagen una vez y la enseña', async () => {
    form.values.representative = { relationTo: 'monsters', value: 3 }
    await render()
    expect(fetchMock).toHaveBeenCalledTimes(1)
    expect(String(fetchMock.mock.calls[0]![0])).toContain('/api/monsters/3')
    expect(host.querySelector('img')?.getAttribute('src')).toBe('/conde.png')
    // Escribir el nombre no vuelve a pedirla.
    form.values.name = 'Frigost 2'
    await render()
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })

  it('si la imagen no carga, deja la silueta', async () => {
    fetchMock.mockResolvedValue({ ok: false })
    form.values.representative = { relationTo: 'npcs', value: 5 }
    await render()
    expect(host.querySelector('[data-silhouette]')).not.toBeNull()
  })
})

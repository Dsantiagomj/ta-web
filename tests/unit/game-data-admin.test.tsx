// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

// La ficha de una misión de DofusDB en el panel (odd/tasks/panel-escritura.md, T6, S8): lo que
// dice DofusDB bajo cada campo de la corrección y «Dónde se usa».

const form = vi.hoisted(() => ({
  values: {} as Record<string, unknown>,
  id: 5 as number | undefined,
}))

vi.mock('@payloadcms/ui', () => ({
  useFormFields: (selector: (state: [Record<string, { value: unknown }>]) => unknown) =>
    selector([
      Object.fromEntries(Object.entries(form.values).map(([key, value]) => [key, { value }])),
    ]),
  useDocumentInfo: () => ({ id: form.id }),
  useLocale: () => ({ code: 'es' }),
  useConfig: () => ({
    config: { serverURL: 'http://panel', routes: { api: '/api', admin: '/admin' } },
  }),
}))

const { DofusDbSays } = await import('@/components/game-data-admin/DofusDbSays')
const { WhereUsed } = await import('@/components/game-data-admin/WhereUsed')
const { Quests } = await import('@/collections/Quests')

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

let root: Root
let host: HTMLElement

beforeEach(() => {
  form.values = {}
  form.id = 5
  host = document.createElement('div')
  document.body.append(host)
  root = createRoot(host)
})

afterEach(() => {
  act(() => root.unmount())
  host.remove()
  vi.restoreAllMocks()
})

const render = (node: React.ReactNode) => act(() => root.render(node))
const flush = () =>
  act(async () => {
    await new Promise((r) => setTimeout(r, 0))
  })

describe('DofusDbSays', () => {
  it('repite la ayuda del campo y dice lo que trae DofusDB', () => {
    form.values = { levelMin: 98, levelMax: 98 }
    render(<DofusDbSays field="level" help="El nivel que enseña la web." />)
    expect(host.textContent).toContain('El nivel que enseña la web.')
    expect(host.textContent).toContain('DofusDB dice: 98')
  })

  it('sin dato de DofusDB no enseña nada más que la ayuda', () => {
    render(<DofusDbSays field="name" help="Cómo se llama." />)
    expect(host.textContent).toBe('Cómo se llama.')
  })
})

function mockApi(bodies: Record<string, unknown> | 'fail') {
  return vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
    const url = String(input)
    if (bodies === 'fail') return new Response('{}', { status: 500 })
    const key = Object.keys(bodies).find((name) => url.includes(`/api/${name}?`))!
    return new Response(JSON.stringify(bodies[key]), { status: 200 })
  })
}

describe('WhereUsed', () => {
  it('pide una vez por tipo, enlaza a cada edición y cuenta los que sobran', async () => {
    const fetchSpy = mockApi({
      checklists: { totalDocs: 7, docs: [{ id: 1, name: 'Nebuloso' }] },
      'quest-guides': { totalDocs: 1, docs: [{ id: 3, title: 'Una guía' }] },
      'achievement-pages': { totalDocs: 0, docs: [] },
    })
    render(<WhereUsed />)
    expect(host.textContent).toContain('Buscando')
    await flush()
    expect(fetchSpy).toHaveBeenCalledTimes(3)
    expect(fetchSpy.mock.calls[0][1]).toMatchObject({ credentials: 'include' })
    const links = [...host.querySelectorAll('a')].map((a) => [
      a.textContent,
      a.getAttribute('href'),
    ])
    expect(links).toEqual([
      ['Nebuloso', 'http://panel/admin/collections/checklists/1'],
      ['Una guía', 'http://panel/admin/collections/quest-guides/3'],
    ])
    expect(host.textContent).toContain('y 6 más')
  })

  it('sin usos dice que ninguna página la usa todavía', async () => {
    mockApi({
      checklists: { totalDocs: 0, docs: [] },
      'quest-guides': { totalDocs: 0, docs: [] },
      'achievement-pages': { totalDocs: 0, docs: [] },
    })
    render(<WhereUsed />)
    await flush()
    expect(host.textContent).toContain('Ninguna página la usa todavía')
  })

  it('si la API falla, lo dice en vez de quedarse cargando', async () => {
    mockApi('fail')
    render(<WhereUsed />)
    await flush()
    expect(host.querySelector('[role="alert"]')?.textContent).toContain('No se pudo comprobar')
  })

  it('sin id (documento nuevo) no pide nada', async () => {
    form.id = undefined
    const fetchSpy = mockApi({})
    render(<WhereUsed />)
    await flush()
    expect(fetchSpy).not.toHaveBeenCalled()
  })
})

describe('colección quests', () => {
  const names = Quests.fields.map((f) => ('name' in f ? f.name : f.type))

  it('abre con el aviso de DofusDB y sigue con «Tu corrección»', () => {
    expect(names.slice(0, 2)).toEqual(['dofusDbNote', 'correction'])
  })

  it('lo en bruto va en un desplegable sin nombre, y «Dónde se usa» en el lateral', () => {
    const fold = Quests.fields.find((f) => f.type === 'collapsible')
    expect(fold).toMatchObject({ label: 'Datos técnicos: datos en bruto de DofusDB' })
    const inFold = (fold as { fields: { name?: string }[] }).fields.map((f) => f.name)
    expect(inFold).toEqual(
      expect.arrayContaining([
        'dofusId',
        'categoryId',
        'startCriterion',
        'startPositions',
        'refreshedAt',
      ]),
    )
    expect(Quests.fields.find((f) => 'name' in f && f.name === 'whereUsed')).toMatchObject({
      type: 'ui',
      admin: { position: 'sidebar' },
    })
  })

  it('lo del fondo del desplegable sigue de solo lectura', () => {
    const fold = Quests.fields.find((f) => f.type === 'collapsible') as {
      fields: { admin?: { readOnly?: boolean } }[]
    }
    for (const field of fold.fields) expect(field.admin?.readOnly).toBe(true)
  })

  it('los campos de la corrección enseñan lo que dice DofusDB', () => {
    const correction = Quests.fields.find((f) => 'name' in f && f.name === 'correction') as {
      fields: { name: string; admin?: { components?: { Description?: unknown } } }[]
    }
    for (const field of correction.fields) {
      expect(field.admin?.components?.Description).toMatchObject({
        path: '/components/game-data-admin/DofusDbSays#DofusDbSays',
      })
    }
  })
})

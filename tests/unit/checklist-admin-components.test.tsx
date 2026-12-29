// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

// Las piezas del editor de checklists (odd/tasks/panel-escritura.md, S4): la ayuda de cada tipo
// de tramo, y «Así se verá» de un paso.

const form = vi.hoisted(() => ({
  values: {} as Record<string, unknown>,
  setValue: vi.fn(),
  disabled: false,
}))

vi.mock('@payloadcms/ui', () => ({
  useField: ({ path }: { path: string }) => ({
    value: form.values[path],
    setValue: (value: unknown) => {
      form.values[path] = value
      form.setValue(path, value)
    },
    disabled: form.disabled,
  }),
  useFormFields: (selector: (state: [Record<string, { value: unknown }>]) => unknown) =>
    selector([
      Object.fromEntries(Object.entries(form.values).map(([key, value]) => [key, { value }])),
    ]),
}))

vi.mock('@/components/quest-guide-admin/linked-quest', () => ({ useApiUrl: () => '/api' }))

const titles = vi.hoisted(() => ({ fetch: vi.fn() }))
vi.mock('@/lib/admin/row-labels', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/admin/row-labels')>()),
  fetchRelationTitle: titles.fetch,
}))

const { SegmentKindHelp } = await import('@/components/checklist-admin/SegmentKindHelp')
const { StepPreview } = await import('@/components/checklist-admin/StepPreview')

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

let root: Root
let host: HTMLElement
beforeEach(() => {
  form.values = {}
  form.setValue.mockClear()
  form.disabled = false
  titles.fetch.mockReset()
  titles.fetch.mockResolvedValue(null)
  host = document.createElement('div')
  document.body.append(host)
  root = createRoot(host)
})
afterEach(() => {
  act(() => root.unmount())
  host.remove()
  vi.unstubAllGlobals()
})

const flush = () => act(async () => void (await Promise.resolve()))

describe('SegmentKindHelp', () => {
  const render = (kind: unknown) => {
    form.values['steps.0.segments.0.kind'] = kind
    act(() => root.render(<SegmentKindHelp path="steps.0.segments.0.kind" />))
  }

  it('dice qué hace el tipo y, si el nombre cambió, cómo se llamaba', () => {
    render('stop')
    expect(host.textContent).toContain(
      'Avanza una misión hasta un objetivo y para. Otro paso la termina después.',
    )
    expect(host.textContent).toContain('Antes: «Detente aquí»')
  })

  it('un tipo que no cambió de nombre no dice «Antes»', () => {
    render('tip')
    expect(host.textContent).toContain('Un recuadro verde')
    expect(host.textContent).not.toContain('Antes')
  })

  it('sin tipo reconocido no pinta nada', () => {
    render(undefined)
    expect(host.textContent).toBe('')
  })
})

describe('StepPreview', () => {
  const steps = {
    steps: 2,
    'steps.0.stepId': 'a',
    'steps.1.stepId': 'b',
    'steps.1.closes': ['a'],
    'steps.0.zone': 'Anutropía',
    'steps.0.segments': 4,
    'steps.0.segments.0.kind': 'plain',
    'steps.0.segments.0.text': 'Habla con el Abuelo.',
    'steps.0.segments.1.kind': 'stop',
    'steps.0.segments.1.text': 'Para aquí.',
    'steps.0.segments.1.quest': 42,
    'steps.0.segments.2.kind': 'tip',
    'steps.0.segments.2.text': 'Compra antes.',
    'steps.0.segments.3.kind': 'must',
    'steps.0.segments.3.text': 'No te lo saltes.',
    'steps.0.quests': 1,
    'steps.0.quests.0.quest': 43,
    'steps.0.quests.0.kind': 'take',
  }
  const render = () => act(() => root.render(<StepPreview path="steps.0.preview" />))

  it('enseña el texto por tipos, la línea «se cierra en el N» y las misiones', () => {
    form.values = { ...steps }
    render()
    const text = host.textContent ?? ''
    expect(text).toContain('Así se verá')
    expect(text).toContain('Paso 1')
    expect(text).toContain('Anutropía')
    expect(text).toContain('Habla con el Abuelo.')
    expect(text).toContain('se cierra en el 2')
    expect(text).toContain('Consejo.')
    expect(text).toContain('Hay que hacerlo.')
    expect(text).toContain('Solo tomarla')
  })

  it('arriba va el título del paso, como en la web; sin él, solo su número', () => {
    form.values = { ...steps }
    render()
    const heading = () => host.querySelector('.ta-sp__top strong')?.textContent
    expect(heading()).toBe('Habla con el Abuelo')
    form.values = { ...steps, 'steps.0.title': 'La casa del Abuelo' }
    render()
    expect(heading()).toBe('La casa del Abuelo')
    form.values = { steps: 1, 'steps.0.stepId': 'a' }
    render()
    expect(heading()).toBe('Paso 1')
  })

  it('una misión sin nombre cargado sale por su id; con nombre, por él', async () => {
    form.values = { ...steps }
    titles.fetch.mockImplementation(async (_api: string, _rel: string, id: number) =>
      id === 42 ? 'El alegre retirado' : null,
    )
    render()
    expect(host.textContent).toContain('Misión #42')
    await flush()
    await flush()
    expect(host.textContent).toContain('El alegre retirado')
    expect(host.textContent).toContain('Misión #43')
    // Una vez por misión, no con cada tecla.
    expect(titles.fetch).toHaveBeenCalledTimes(2)
    form.values['steps.0.segments.0.text'] = 'Otro texto.'
    render()
    await flush()
    expect(titles.fetch).toHaveBeenCalledTimes(2)
  })

  it('sin texto todavía, lo dice', () => {
    form.values = { steps: 1, 'steps.0.stepId': 'a' }
    render()
    expect(host.textContent).toContain('Escribe el texto del paso')
  })

  it('cambia de paso según la fila donde está', () => {
    form.values = { ...steps, 'steps.1.segments': 1, 'steps.1.segments.0.text': 'Otro paso.' }
    act(() => root.render(<StepPreview path="steps.1.preview" />))
    expect(host.textContent).toContain('Paso 2')
    expect(host.textContent).toContain('Otro paso.')
    expect(host.textContent).not.toContain('Habla con el Abuelo.')
  })
})

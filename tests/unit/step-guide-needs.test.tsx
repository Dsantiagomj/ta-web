// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { doneQuestIds } from '@/components/checklist-admin/step-quests'
import { stepGuideNeedsResponse } from '@/endpoints/step-guide-needs'

// «Lo que piden las guías» en la pestaña «Necesitarás» de un paso del panel: qué misiones mira,
// quién puede pedirlo y lo que enseña.

const form = vi.hoisted(() => ({ values: {} as Record<string, unknown> }))
const fieldsOf = (values: Record<string, unknown>) =>
  Object.fromEntries(Object.entries(values).map(([key, value]) => [key, { value }]))

vi.mock('@payloadcms/ui', () => ({
  useFormFields: (selector: (state: [Record<string, { value: unknown }>]) => unknown) =>
    selector([fieldsOf(form.values)]),
}))
vi.mock('@/components/quest-guide-admin/linked-quest', () => ({ useApiUrl: () => '/api' }))

const { StepGuideNeeds } = await import('@/components/checklist-admin/StepGuideNeeds')

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

const PATH = 'steps.1.guideNeeds'

describe('doneQuestIds', () => {
  it('las del paso, sin las que solo se aceptan, las genéricas ni las repetidas', () => {
    const fields = fieldsOf({
      'steps.0.quests': 1,
      'steps.0.quests.0.quest': 9,
      'steps.1.quests': 6,
      'steps.1.quests.0.quest': 1,
      'steps.1.quests.0.kind': 'mandatory',
      'steps.1.quests.1.quest': 2,
      'steps.1.quests.1.kind': 'take',
      'steps.1.quests.2.quest': 3,
      'steps.1.quests.2.alternatives': [4],
      'steps.1.quests.3.quest': 5,
      'steps.1.quests.3.kind': 'optional',
      'steps.1.quests.4.quest': 1,
      'steps.1.quests.5.quest': null,
    })
    expect(doneQuestIds(fields, PATH)).toEqual([1, 5])
    expect(doneQuestIds({}, PATH)).toEqual([])
  })
})

describe('GET /api/checklists/guide-needs', () => {
  const ask = (quests: unknown, user: unknown = { id: 1 }, read = vi.fn(async () => [])) =>
    stepGuideNeedsResponse({ user, quests, read }).then((response) => ({
      status: response.status,
      read,
    }))

  it('sin cuenta del panel, 401 y no lee nada', async () => {
    const { status, read } = await ask('1', null)
    expect(status).toBe(401)
    expect(read).not.toHaveBeenCalled()
  })

  it('una lista que no es de ID, 400', async () => {
    const many = Array.from({ length: 101 }, (_, n) => n + 1).join(',')
    for (const quests of [null, '', 'a', '1,', '0', '99999999999', many]) {
      expect((await ask(quests)).status).toBe(400)
    }
  })

  it('lee cada misión una vez', async () => {
    const { status, read } = await ask('3,1,3')
    expect(status).toBe(200)
    expect(read).toHaveBeenCalledWith([3, 1])
  })

  it('un fallo de la base se apunta y sale 500', async () => {
    const onError = vi.fn()
    const read = async () => {
      throw new Error('sin base')
    }
    const response = await stepGuideNeedsResponse({ user: {}, quests: '1', read, onError })
    expect(response.status).toBe(500)
    expect(onError).toHaveBeenCalledOnce()
  })
})

describe('StepGuideNeeds', () => {
  let root: Root
  let host: HTMLElement
  beforeEach(() => {
    form.values = {}
    host = document.createElement('div')
    document.body.append(host)
    root = createRoot(host)
  })
  afterEach(() => {
    act(() => root.unmount())
    host.remove()
    vi.unstubAllGlobals()
  })
  const render = () => act(async () => root.render(<StepGuideNeeds path={PATH} />))

  it('dice si la checklist lo saca sola o si hay que escribirlo', async () => {
    await render()
    expect(host.textContent).toContain('todavía no sale solo')
    form.values = { needsFromGuides: true }
    await act(async () => root.render(<StepGuideNeeds key="otra" path={PATH} />))
    expect(host.textContent).toContain('Sale solo en la página')
  })

  it('sin misiones lo dice y no pide nada', async () => {
    const fetched = vi.fn()
    vi.stubGlobal('fetch', fetched)
    await render()
    expect(host.textContent).toContain('Añade misiones')
    expect(fetched).not.toHaveBeenCalled()
  })

  it('enseña por misión lo que pide su guía, lo que se conserva y la que no tiene guía', async () => {
    form.values = { 'steps.1.quests': 2, 'steps.1.quests.0.quest': 1, 'steps.1.quests.1.quest': 2 }
    const fetched = vi.fn(async (_url: string) =>
      Response.json([
        {
          quest: 1,
          name: 'Alma máster',
          items: [
            { name: 'Trigo', quantity: 12, held: false },
            { name: 'Dofus ocre', quantity: 1, held: true },
          ],
        },
        { quest: 2, name: 'Sin guía', items: null },
      ]),
    )
    vi.stubGlobal('fetch', fetched)
    await render()
    expect(fetched.mock.calls[0]![0]).toBe('/api/checklists/guide-needs?quests=1,2')
    const [first, second] = [...host.querySelectorAll('li')].map((li) => li.textContent)
    expect(first).toBe('Alma máster12 × Trigo · 1 × Dofus ocre (se conserva)')
    expect(second).toBe('Sin guíaSin guía publicada')
  })

  it('si falla lo dice y se puede reintentar', async () => {
    form.values = { 'steps.1.quests': 1, 'steps.1.quests.0.quest': 1 }
    const fetched = vi
      .fn()
      .mockResolvedValueOnce(new Response('', { status: 500 }))
      .mockResolvedValueOnce(Response.json([{ quest: 1, name: 'Alma máster', items: [] }]))
    vi.stubGlobal('fetch', fetched)
    await render()
    expect(host.textContent).toContain('No se pudo cargar')
    await act(async () => host.querySelector('button')!.click())
    expect(host.textContent).toContain('No pide objetos')
  })
})

// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { StepOutline } from '@/components/admin/StepOutline'
import { CommentsIsland } from '@/components/game/comments/CommentsIsland'

// El foco se mueve cuando React ya pintó, no en el fotograma siguiente: en un equipo lento el
// fotograma llega antes y el foco se pierde o cae en otro sitio. Aquí llega siempre antes.
;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

const outline = vi.hoisted(() => ({
  fields: {} as Record<string, { value: unknown }>,
  moveFieldRow: vi.fn(),
}))
vi.mock('@payloadcms/ui', () => ({
  useForm: () => ({ moveFieldRow: outline.moveFieldRow }),
  useFormFields: (pick: (context: [unknown]) => unknown) => pick([outline.fields]),
}))
vi.mock('@/lib/site/me', () => ({ getMe: async () => ({ signedIn: true }) }))

let host: HTMLElement
let root: Root

beforeEach(() => {
  host = document.createElement('div')
  document.body.appendChild(host)
  root = createRoot(host)
})

afterEach(() => {
  act(() => root.unmount())
  host.remove()
  vi.unstubAllGlobals()
})

const frameFirst = () =>
  vi.stubGlobal('requestAnimationFrame', (run: FrameRequestCallback) => {
    run(0)
    return 0
  })
const button = (label: string) =>
  [...host.querySelectorAll('button')].find(
    (b) => b.textContent === label || b.getAttribute('aria-label') === label,
  )!

describe('el foco tras pintar', () => {
  it('un paso movido en el esquema conserva el foco en su sitio nuevo', async () => {
    const steps = (ids: string[]) => ({
      steps: { value: ids.length },
      ...Object.fromEntries(ids.map((id, n) => [`steps.${n}.id`, { value: id }])),
    })
    outline.fields = steps(['a', 'b', 'c'])
    outline.moveFieldRow.mockImplementation(() => {
      outline.fields = steps(['b', 'a', 'c'])
    })
    const field = { name: 'outline', label: 'Orden' } as never
    await act(async () => root.render(<StepOutline field={field} path="" schemaPath="" />))
    const [first] = host.querySelectorAll<HTMLElement>('li')
    frameFirst()

    await act(async () => first!.querySelectorAll('button')[1]!.click())

    expect(host.querySelectorAll('li')[1]).toBe(first)
    expect(document.activeElement).toBe(first)
  })

  it('al cancelar la edición de un comentario vuelve a su menú', async () => {
    const comment = {
      id: 'c1',
      author: { name: 'Lin', head: null },
      body: 'Gracias por la guía',
      createdAt: new Date().toISOString(),
      editedAt: null,
      mine: true,
      editable: true,
      reported: false,
    }
    vi.stubGlobal(
      'fetch',
      vi.fn(async () =>
        Response.json({
          comments: [comment],
          next: null,
          viewer: { signedIn: true, canWrite: true, author: comment.author },
        }),
      ),
    )
    await act(async () => root.render(<CommentsIsland guideId={1} />))
    const menu = () => host.querySelector<HTMLElement>('#cmt-menu-c1')
    await vi.waitFor(() => expect(menu()).not.toBeNull())
    await act(async () => menu()!.click())
    await act(async () => button('Editar').click())
    expect(menu()).toBeNull()
    frameFirst()

    await act(async () => button('Cancelar').click())

    expect(menu()).not.toBeNull()
    expect(document.activeElement).toBe(menu())
  })
})
